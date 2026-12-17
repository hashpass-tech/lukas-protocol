// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Deployers} from "v4-core/test/utils/Deployers.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency} from "v4-core/src/types/Currency.sol";
import {PoolSwapTest} from "v4-core/src/test/PoolSwapTest.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {MockERC20} from "solmate/src/test/utils/mocks/MockERC20.sol";
import {FixedPointMathLib} from "solmate/src/utils/FixedPointMathLib.sol";
import {LukasToken} from "../src/LukasToken.sol";
import {StabilizerVault} from "../src/StabilizerVault.sol";
import {LatAmBasketIndex} from "../src/oracles/LatAmBasketIndex.sol";
import {SyntheticPesoAMM} from "../src/testing/SyntheticPesoAMM.sol";
import {SyntheticPesoToken} from "../src/testing/SyntheticPesoToken.sol";
import {LukasHook} from "../src/LukasHook.sol";
import {LukasRebalanceExecutor} from "../src/LukasRebalanceExecutor.sol";
import {LukasHookProxyFactory} from "../src/deployment/LukasHookProxyFactory.sol";

/// @notice Local end-to-end exercise of the whitepaper basket, LUKAS pool,
///         upgradeable hook, vault supply actions, and test-only peso AMMs.
contract LukasFullCycleE2ETest is Deployers {
    using PoolIdLibrary for PoolKey;

    uint160 private constant PERMISSION_MASK = (1 << 14) - 1;
    uint160 private constant REQUIRED_PERMISSIONS = (1 << 13) | (1 << 6);
    uint256 private constant MAX_SALT_ATTEMPTS = 500_000;
    uint32 private constant ORACLE_TWAP_WINDOW = 30 minutes;
    uint256 private constant INITIAL_LUKAS_SUPPLY = 1_000_000e18;

    MockERC20 private usdc;
    SyntheticPesoAMM[5] private pesoMarkets;
    LatAmBasketIndex private basket;
    LukasToken private lukas;
    StabilizerVault private vault;
    LukasHook private hook;
    LukasRebalanceExecutor private executor;
    function setUp() public {
        deployFreshManagerAndRouters();

        usdc = new MockERC20("Sera USD", "sUSD", 6);
        usdc.mint(address(this), 1_000_000e6);
        _deployPesoReferenceMarkets();

        basket = _deployBasket(false);
        vm.warp(block.timestamp + ORACLE_TWAP_WINDOW);
        basket.finalize();

        lukas = new LukasToken(INITIAL_LUKAS_SUPPLY);
        vault = new StabilizerVault(address(lukas), address(basket), address(usdc));
        lukas.setMinter(address(vault));
        usdc.mint(address(vault), 5_000e6);

        hook = _deployHook(address(basket), address(vault));
        _initializeLukasPool();

        executor = new LukasRebalanceExecutor(
            key,
            hook,
            address(this),
            1_000e18,
            500e6,
            100,
            500,
            hook.MIN_TWAP_WINDOW(),
            1 minutes
        );
        executor.setOperator(address(this), true);
        vault.setAuthorized(address(executor), true);
        executor.setPaused(false);
    }

    function testFullCycleTracksBasketPricesUserTradesAndWeightVersion() public {
        uint256 canonicalFair = basket.getLukasFairPriceInUSDC();
        assertEq(canonicalFair, 97_597_500_000_000_000, "canonical whitepaper basket value");

        (uint256 initialPoolPrice,,,) = hook.getPegStatus(key);
        assertApproxEqAbs(initialPoolPrice, canonicalFair, 1e10);

        // A user buys LUKAS with USDC; the main-pool spot and sustained TWAP
        // move above the weighted basket reference.
        _swap(Currency.wrap(address(usdc)), 50e6);
        (uint256 afterUserBuy, uint256 fairAfterBuy,, bool isOverPeg) = hook.getPegStatus(key);
        assertTrue(isOverPeg);
        assertGt(afterUserBuy, fairAfterBuy);

        vm.warp(block.timestamp + ORACLE_TWAP_WINDOW);
        (uint256 buyTwap,) = hook.getTwapPrice(key, ORACLE_TWAP_WINDOW);
        assertGt(buyTwap, fairAfterBuy);

        uint256 supplyBeforeMint = lukas.totalSupply();
        uint256 vaultUsdcBeforeMint = usdc.balanceOf(address(vault));
        uint256 sellOutput = executor.rebalance(key, 250e18);
        (uint256 afterExecutorSell, uint256 fairAfterSell,,) = hook.getPegStatus(key);
        assertEq(lukas.totalSupply(), supplyBeforeMint + 250e18, "over-peg path mints through the vault");
        assertGt(usdc.balanceOf(address(vault)), vaultUsdcBeforeMint, "sale proceeds return as vault collateral");
        assertGt(sellOutput, 0);
        assertLt(_deviation(afterExecutorSell, fairAfterSell), _deviation(afterUserBuy, fairAfterBuy));

        // A user then sells LUKAS. The executor spends bounded vault USDC,
        // buys the token, transfers it to the vault, and burns it atomically.
        _swap(Currency.wrap(address(lukas)), 500e18);
        (uint256 afterUserSell, uint256 fairBeforeBuyback,, bool stillOverPeg) = hook.getPegStatus(key);
        assertFalse(stillOverPeg);
        assertLt(afterUserSell, fairBeforeBuyback);
        vm.warp(block.timestamp + ORACLE_TWAP_WINDOW);

        uint256 supplyBeforeBurn = lukas.totalSupply();
        uint256 vaultUsdcBeforeBuyback = usdc.balanceOf(address(vault));
        uint256 buybackOutput = executor.rebalance(key, 20e6);
        (uint256 afterExecutorBuyback,,,) = hook.getPegStatus(key);
        assertEq(lukas.totalSupply(), supplyBeforeBurn - buybackOutput, "under-peg output is burned");
        assertLt(usdc.balanceOf(address(vault)), vaultUsdcBeforeBuyback, "buyback uses vault collateral");
        assertGt(afterExecutorBuyback, afterUserSell, "buyback moves pool price upward");

        // Move BRL/USD through its local synthetic AMM, wait for the 30-minute
        // feed TWAP, and confirm the canonical 40% weight changes the LPI.
        uint256 fairBeforePesoMove = basket.getLukasFairPriceInUSDC();
        pesoMarkets[0].swapExactInput(false, 1e6, 1, address(this), block.timestamp + 1);
        vm.warp(block.timestamp + ORACLE_TWAP_WINDOW);
        (uint256 brlPriceAfterMove,) = pesoMarkets[0].getPriceUSD();
        assertGt(brlPriceAfterMove, 20_000_000, "BRL AMM price should rise after a USDC buy");
        uint256 fairAfterPesoMove = basket.getLukasFairPriceInUSDC();
        assertGt(fairAfterPesoMove, fairBeforePesoMove, "the BRL move flows into its 40% index weight");

        (uint256 poolPriceAfterPesoMove, uint256 updatedFair,, bool overPegAfterPesoMove) = hook.getPegStatus(key);
        assertFalse(overPegAfterPesoMove);
        assertLt(poolPriceAfterPesoMove, updatedFair, "the new basket value makes LUKAS under-peg");

        uint256 supplyBeforePesoBuyback = lukas.totalSupply();
        executor.rebalance(key, 20e6);
        assertLt(lukas.totalSupply(), supplyBeforePesoBuyback, "peso price movement triggers a buyback burn");

        // The whitepaper basket stays fixed after finalization. A weight change
        // is represented by a separately configured and finalized index version.
        LatAmBasketIndex reweightedBasket = _deployBasket(true);
        assertEq(reweightedBasket.weights("BRL"), 3_000);
        assertEq(reweightedBasket.weights("MXN"), 4_000);
        assertLt(
            reweightedBasket.getLukasFairPriceInUSDC(),
            basket.getLukasFairPriceInUSDC(),
            "moving weight from stronger BRL to lower MXN reduces the index reference"
        );

        hook.setBasketIndex(address(reweightedBasket));
        vault.setBasketIndex(address(reweightedBasket));
        assertEq(address(executor.basketIndex()), address(reweightedBasket));
        vm.warp(block.timestamp + ORACLE_TWAP_WINDOW);

        (uint256 priceBeforeReweightedSale, uint256 fairAfterReweight,, bool overPegAfterReweight) =
            hook.getPegStatus(key);
        assertTrue(overPegAfterReweight, "new finalized basket version makes pool over-peg");
        uint256 supplyBeforeReweightedSale = lukas.totalSupply();
        executor.rebalance(key, 100e18);
        (uint256 priceAfterReweightedSale,,,) = hook.getPegStatus(key);
        assertGt(lukas.totalSupply(), supplyBeforeReweightedSale, "new basket version triggers a mint-and-sell");
        assertLt(priceAfterReweightedSale, priceBeforeReweightedSale);
        assertGt(fairAfterReweight, 0);
    }

    function testFinalizedCanonicalBasketWeightsCannotBeEdited() public {
        (string[] memory currencies, uint256[] memory weights) = basket.getWeights();
        assertEq(currencies.length, 5);
        assertEq(weights[0], 4_000);
        assertEq(weights[1], 3_000);
        assertEq(weights[2], 1_500);
        assertEq(weights[3], 1_000);
        assertEq(weights[4], 500);

        vm.expectRevert(LatAmBasketIndex.BasketAlreadyFinalized.selector);
        basket.setWeight("BRL", 3_000);
    }

    function testStaleBasketBlocksRebalancingButDoesNotBlockUserSwaps() public {
        vm.warp(block.timestamp + 2 days);
        _swap(Currency.wrap(address(usdc)), 1e6);

        vm.expectRevert(LukasRebalanceExecutor.StaleBasketPrice.selector);
        executor.rebalance(key, 1e6);
    }

    function _deployPesoReferenceMarkets() private {
        string[5] memory currencies = ["BRL", "MXN", "COP", "CLP", "ARS"];
        string[5] memory symbols = ["BRZ", "MXNB", "COPM", "CHLT", "ARST"];
        uint256[5] memory quoteAmounts = [uint256(20e6), 5_800_000, 25_000, 110_000, 100_000];

        for (uint256 i; i < currencies.length; ++i) {
            SyntheticPesoToken token = new SyntheticPesoToken(currencies[i], symbols[i], address(this));
            token.mint(address(this), 100e18);
            SyntheticPesoAMM market = new SyntheticPesoAMM(
                address(token), address(usdc), currencies[i], 1e8, ORACLE_TWAP_WINDOW, 1 days, address(this)
            );
            token.approve(address(market), type(uint256).max);
            usdc.approve(address(market), type(uint256).max);
            market.addLiquidity(100e18, quoteAmounts[i], 0, 0, address(this), block.timestamp + 1);
            pesoMarkets[i] = market;
        }
    }

    function _deployBasket(bool useAlternateWeights) private returns (LatAmBasketIndex index) {
        index = new LatAmBasketIndex();
        if (useAlternateWeights) {
            index.setWeight("BRL", 3_000);
            index.setWeight("MXN", 4_000);
        }

        index.setFeed("BRL", address(pesoMarkets[0]));
        index.setFeed("MXN", address(pesoMarkets[1]));
        index.setFeed("COP", address(pesoMarkets[2]));
        index.setFeed("CLP", address(pesoMarkets[3]));
        index.setFeed("ARS", address(pesoMarkets[4]));
        if (useAlternateWeights) {
            index.finalize();
        }
    }

    function _deployHook(address basketAddress, address vaultAddress) private returns (LukasHook deployedHook) {
        LukasHook implementation = new LukasHook(manager);
        LukasHookProxyFactory factory = new LukasHookProxyFactory();
        bytes memory initCall = abi.encodeCall(
            LukasHook.initialize,
            (basketAddress, vaultAddress, address(lukas), address(usdc), address(this))
        );
        bytes32 salt = _findSalt(factory, address(implementation), initCall);
        address proxy = factory.deploy(address(implementation), initCall, salt);
        deployedHook = LukasHook(payable(proxy));
        assertEq(uint160(proxy) & PERMISSION_MASK, REQUIRED_PERMISSIONS);
    }

    function _initializeLukasPool() private {
        Currency currencyLukas = Currency.wrap(address(lukas));
        Currency currencyUsdc = Currency.wrap(address(usdc));
        Currency currency0 = address(lukas) < address(usdc) ? currencyLukas : currencyUsdc;
        Currency currency1 = address(lukas) < address(usdc) ? currencyUsdc : currencyLukas;
        key = PoolKey(currency0, currency1, 3000, 60, IHooks(address(hook)));
        manager.initialize(key, _sqrtPriceForFairPrice(basket.getLukasFairPriceInUSDC()));

        lukas.approve(address(modifyLiquidityRouter), type(uint256).max);
        usdc.approve(address(modifyLiquidityRouter), type(uint256).max);
        lukas.approve(address(swapRouter), type(uint256).max);
        usdc.approve(address(swapRouter), type(uint256).max);

        modifyLiquidityRouter.modifyLiquidity(
            key,
            IPoolManager.ModifyLiquidityParams({
                tickLower: -887220,
                tickUpper: 887220,
                liquidityDelta: 1e16,
                salt: bytes32(0)
            }),
            bytes("")
        );
    }

    function _swap(Currency input, uint256 amountIn) private {
        bool zeroForOne = key.currency0 == input;
        swapRouter.swap(
            key,
            IPoolManager.SwapParams({
                zeroForOne: zeroForOne,
                amountSpecified: -int256(amountIn),
                sqrtPriceLimitX96: zeroForOne ? MIN_PRICE_LIMIT : MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            bytes("")
        );
    }

    function _sqrtPriceForFairPrice(uint256 fairPrice) private view returns (uint160) {
        uint256 rawPriceX30 = address(lukas) < address(usdc) ? fairPrice : FullMath.mulDiv(1e60, 1, fairPrice);
        uint256 ratioX192 = FullMath.mulDiv(rawPriceX30, uint256(1) << 192, 1e30);
        return uint160(FixedPointMathLib.sqrt(ratioX192));
    }

    function _deviation(uint256 poolPrice, uint256 fairPrice) private pure returns (uint256) {
        uint256 difference = poolPrice > fairPrice ? poolPrice - fairPrice : fairPrice - poolPrice;
        return FullMath.mulDiv(difference, 10_000, fairPrice);
    }

    function _findSalt(LukasHookProxyFactory factory, address implementation, bytes memory initCall)
        private
        view
        returns (bytes32)
    {
        bytes32 initCodeHash = factory.proxyInitCodeHash(implementation, initCall);
        for (uint256 nonce; nonce < MAX_SALT_ATTEMPTS; ++nonce) {
            bytes32 salt = keccak256(abi.encode(block.chainid, address(factory), nonce));
            address candidate = address(
                uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(factory), salt, initCodeHash))))
            );
            if ((uint160(candidate) & PERMISSION_MASK) == REQUIRED_PERMISSIONS) return salt;
        }
        revert("no valid hook permission salt found");
    }
}

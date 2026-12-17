// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Deployers} from "v4-core/test/utils/Deployers.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency} from "v4-core/src/types/Currency.sol";
import {PoolSwapTest} from "v4-core/src/test/PoolSwapTest.sol";
import {MockERC20} from "solmate/src/test/utils/mocks/MockERC20.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {Vm} from "forge-std/Vm.sol";
import {LukasHook} from "../src/LukasHook.sol";
import {LukasRebalanceExecutor} from "../src/LukasRebalanceExecutor.sol";
import {LukasHookProxyFactory} from "../src/deployment/LukasHookProxyFactory.sol";
import {LukasToken} from "../src/LukasToken.sol";
import {StabilizerVault} from "../src/StabilizerVault.sol";

contract MockBasketIndex {
    function getLukasFairPriceInUSDC() external pure returns (uint256) {
        return 1e18;
    }

    function hasStaleFeeds() external pure returns (bool) {
        return false;
    }
}

contract LukasHookV2TestImplementation is LukasHook {
    constructor(IPoolManager manager_) LukasHook(manager_) {}

    function contractVersion() external pure override returns (uint64) {
        return 2;
    }
}

contract LukasHookUpgradeableTest is Deployers {
    using PoolIdLibrary for PoolKey;

    uint160 private constant PERMISSION_MASK = (1 << 14) - 1;
    uint160 private constant REQUIRED_PERMISSIONS = (1 << 13) | (1 << 6);
    uint256 private constant MAX_SALT_ATTEMPTS = 500_000;
    bytes32 private constant LUKAS_HOOK_STORAGE =
        0xf018f80e860a85aa49d50edca1c731b685d2a631e0fccc83939dd52a3ff01700;

    LukasToken private lukas;
    MockERC20 private usdc;
    MockBasketIndex private basket;
    StabilizerVault private vault;
    LukasHook private implementation;
    LukasHook private hook;
    LukasHookProxyFactory private factory;
    address private hookOwner;

    function setUp() public {
        deployFreshManagerAndRouters();
        lukas = new LukasToken(1_000_000e18);
        usdc = new MockERC20("Sera USD", "sUSD", 6);
        usdc.mint(address(this), type(uint128).max);
        lukas.approve(address(modifyLiquidityRouter), type(uint256).max);
        usdc.approve(address(modifyLiquidityRouter), type(uint256).max);
        lukas.approve(address(swapRouter), type(uint256).max);
        usdc.approve(address(swapRouter), type(uint256).max);

        basket = new MockBasketIndex();
        vault = new StabilizerVault(address(lukas), address(basket), address(usdc));
        lukas.setMinter(address(vault));
        usdc.mint(address(vault), 1_000e6);
        hookOwner = address(this);
        implementation = new LukasHook(manager);
        factory = new LukasHookProxyFactory();

        bytes memory initializationCall = abi.encodeCall(
            LukasHook.initialize, (address(basket), address(vault), address(lukas), address(usdc), hookOwner)
        );
        bytes32 salt = _findSalt(factory, address(implementation), initializationCall);
        address proxy = factory.deploy(address(implementation), initializationCall, salt);
        hook = LukasHook(payable(proxy));

        Currency currencyLukas = Currency.wrap(address(lukas));
        Currency currencyUsdc = Currency.wrap(address(usdc));
        Currency currency0 = address(lukas) < address(usdc) ? currencyLukas : currencyUsdc;
        Currency currency1 = address(lukas) < address(usdc) ? currencyUsdc : currencyLukas;
        key = PoolKey(currency0, currency1, 3000, 60, IHooks(proxy));

        uint160 q96 = uint160(1 << 96);
        uint160 initialSqrtPrice =
            address(lukas) < address(usdc) ? uint160(uint256(q96) / 1e6) : uint160(uint256(q96) * 1e6);
        manager.initialize(key, initialSqrtPrice);

        IPoolManager.ModifyLiquidityParams memory liquidity = IPoolManager.ModifyLiquidityParams({
            tickLower: -887220, tickUpper: 887220, liquidityDelta: 1e16, salt: bytes32(0)
        });
        modifyLiquidityRouter.modifyLiquidity(key, liquidity, bytes(""));
    }

    function testUUPSHookObservesPoolSwapAndPreservesProxyStateOnUpgrade() public {
        assertEq(uint160(address(hook)) & PERMISSION_MASK, REQUIRED_PERMISSIONS);
        assertEq(address(hook.basketIndex()), address(basket));
        assertEq(address(hook.stabilizerVault()), address(vault));
        assertEq(hook.owner(), hookOwner);
        assertEq(hook.minDeviationBps(), 100);
        assertEq(hook.contractVersion(), 1);
        assertFalse(hook.autoStabilize());

        LukasHookV2TestImplementation v2 = new LukasHookV2TestImplementation(manager);

        vm.prank(address(0xCAFE));
        vm.expectRevert(LukasHook.Unauthorized.selector);
        hook.upgradeToAndCall(address(v2), bytes(""));

        hook.upgradeToAndCall(address(v2), bytes(""));
        assertEq(hook.contractVersion(), 2);
        assertEq(address(hook.basketIndex()), address(basket));
        assertEq(address(hook.stabilizerVault()), address(vault));
        assertEq(hook.lukasToken(), address(lukas));
        assertEq(hook.usdcToken(), address(usdc));
        assertEq(hook.owner(), hookOwner);
        assertEq(hook.minDeviationBps(), 100);

        vm.expectRevert(Initializable.InvalidInitialization.selector);
        implementation.initialize(address(basket), address(0xBEEF), address(lukas), address(usdc), hookOwner);

        vm.recordLogs();
        bool zeroForOne = address(lukas) < address(usdc);
        swapRouter.swap(
            key,
            IPoolManager.SwapParams({
                zeroForOne: zeroForOne,
                amountSpecified: -int256(100e18),
                sqrtPriceLimitX96: zeroForOne ? MIN_PRICE_LIMIT : MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            bytes("")
        );

        Vm.Log[] memory logs = vm.getRecordedLogs();
        bytes32 expectedTopic = keccak256("RebalanceSuggested(bytes32,bool,uint256,uint256,uint256)");
        bool foundSignal;
        for (uint256 i; i < logs.length; ++i) {
            if (logs[i].emitter != address(hook) || logs[i].topics[0] != expectedTopic) continue;
            (bool isOverPeg, uint256 poolPrice, uint256 fairPrice, uint256 deviationBps) =
                abi.decode(logs[i].data, (bool, uint256, uint256, uint256));
            assertFalse(isOverPeg);
            assertGt(poolPrice, 0);
            assertEq(fairPrice, 1e18);
            assertGe(deviationBps, 100);
            foundSignal = true;
            break;
        }
        assertTrue(foundSignal, "pool swap did not emit a rebalance signal from the proxy hook");
    }

    function testTwapGuardAllowsBoundedExecutorToRebalanceActualPool() public {
        bool sellLukasZeroForOne = address(lukas) < address(usdc);
        swapRouter.swap(
            key,
            IPoolManager.SwapParams({
                zeroForOne: sellLukasZeroForOne,
                amountSpecified: -int256(100e18),
                sqrtPriceLimitX96: sellLukasZeroForOne ? MIN_PRICE_LIMIT : MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            bytes("")
        );

        (uint256 priceAfterSell, uint256 fairPrice,, bool overPeg) = hook.getPegStatus(key);
        assertFalse(overPeg, "selling LUKAS should move the pool below fair value");
        assertEq(fairPrice, 1e18);

        LukasRebalanceExecutor executor = new LukasRebalanceExecutor(
            key, hook, address(this), 100e18, 100e6, 100, 500, hook.MIN_TWAP_WINDOW(), 5 minutes
        );
        executor.setOperator(address(this), true);
        vault.setAuthorized(address(executor), true);
        assertTrue(executor.paused());
        vm.expectRevert(LukasRebalanceExecutor.Paused.selector);
        executor.rebalance(key, 100e6);
        executor.setPaused(false);

        vm.warp(block.timestamp + hook.MIN_TWAP_WINDOW());
        (uint256 twapPrice,) = hook.getTwapPrice(key, hook.MIN_TWAP_WINDOW());
        assertLt(twapPrice, fairPrice, "TWAP should retain the sustained under-peg price");

        uint256 supplyBefore = lukas.totalSupply();
        uint256 amountOut = executor.rebalance(key, 100e6);
        (uint256 priceAfterBuy,,,) = _readPegStatus();
        assertGt(amountOut, 0);
        assertGt(priceAfterBuy, priceAfterSell, "executor buy should raise the pool price");
        assertLt(lukas.totalSupply(), supplyBefore, "the buyback output should be burned by the vault");
    }

    function testTwapHistorySurvivesMoreThanLegacyCapacityOfFrequentSwaps() public {
        bool sellLukasZeroForOne = address(lukas) < address(usdc);
        uint256 twapEnd = block.timestamp + hook.MIN_TWAP_WINDOW();

        // The old 64-entry ring lost the initial observation after this many
        // 12-second blocks, leaving less than the 30-minute minimum window.
        for (uint256 i; i < 70; ++i) {
            vm.warp(block.timestamp + 12);
            vm.roll(block.number + 1);
            swapRouter.swap(
                key,
                IPoolManager.SwapParams({
                    zeroForOne: sellLukasZeroForOne,
                    amountSpecified: -int256(1e15),
                    sqrtPriceLimitX96: sellLukasZeroForOne ? MIN_PRICE_LIMIT : MAX_PRICE_LIMIT
                }),
                PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
                bytes("")
            );
        }

        vm.warp(twapEnd);
        (uint256 twapPrice,) = hook.getTwapPrice(key, hook.MIN_TWAP_WINDOW());
        assertGt(twapPrice, 0, "frequent swaps must not erase the minimum TWAP window");
    }

    function testLegacyObservationRingMigratesIntoAppendOnlyHistory() public {
        // Recreate the pre-history-ring proxy state in the namespaced storage:
        // the mapping is field 5, the legacy ring starts at offset 0, its packed
        // metadata is at offset 64, and the appended ring starts at offset 65.
        bytes32 observationsSlot = keccak256(abi.encode(key.toId(), uint256(LUKAS_HOOK_STORAGE) + 5));
        bytes32 legacyObservation = vm.load(address(hook), bytes32(uint256(observationsSlot) + 65));
        vm.store(address(hook), observationsSlot, legacyObservation);
        vm.store(address(hook), bytes32(uint256(observationsSlot) + 65), bytes32(0));

        bytes32 legacyMetadataSlot = bytes32(uint256(observationsSlot) + 64);
        uint256 legacyMetadata = uint256(vm.load(address(hook), legacyMetadataSlot));
        vm.store(
            address(hook),
            legacyMetadataSlot,
            bytes32(legacyMetadata | (uint256(1) << 112) | (uint256(1) << 120))
        );
        bytes32 historyMetadataSlot = bytes32(uint256(observationsSlot) + 65 + 2048);
        vm.store(address(hook), historyMetadataSlot, bytes32(0));

        vm.warp(block.timestamp + hook.MIN_TWAP_WINDOW());
        assertEq(hook.migrateObservationHistory(key), 1);
        (uint256 twapPrice,) = hook.getTwapPrice(key, hook.MIN_TWAP_WINDOW());
        assertGt(twapPrice, 0, "migrated observations must still support the minimum TWAP");
        assertEq(hook.migrateObservationHistory(key), 0, "a migrated pool must not be copied twice");
    }

    function testInverseTokenOrderingNormalizesToSameHumanPrice() public {
        address usdcAddress = address(uint160(0x100000));
        address lukasAddress = address(uint160(0x200000));
        MockERC20 usdcTemplate = new MockERC20("Sera USD", "sUSD", 6);
        MockERC20 lukasTemplate = new MockERC20("LUKAS", "LKS", 18);
        vm.etch(usdcAddress, address(usdcTemplate).code);
        vm.copyStorage(address(usdcTemplate), usdcAddress);
        vm.etch(lukasAddress, address(lukasTemplate).code);
        vm.copyStorage(address(lukasTemplate), lukasAddress);
        MockERC20 lowUsdc = MockERC20(usdcAddress);
        MockERC20 highLukas = MockERC20(lukasAddress);
        lowUsdc.mint(address(this), type(uint128).max);
        highLukas.mint(address(this), type(uint128).max);
        lowUsdc.approve(address(modifyLiquidityRouter), type(uint256).max);
        highLukas.approve(address(modifyLiquidityRouter), type(uint256).max);

        LukasHook inverseImplementation = new LukasHook(manager);
        LukasHookProxyFactory inverseFactory = new LukasHookProxyFactory();
        bytes memory initializationCall = abi.encodeCall(
            LukasHook.initialize, (address(basket), address(0xBEEF), lukasAddress, usdcAddress, hookOwner)
        );
        bytes32 salt = _findSalt(inverseFactory, address(inverseImplementation), initializationCall);
        address inverseProxy = inverseFactory.deploy(address(inverseImplementation), initializationCall, salt);
        LukasHook inverseHook = LukasHook(payable(inverseProxy));

        PoolKey memory inverseKey =
            PoolKey(Currency.wrap(usdcAddress), Currency.wrap(lukasAddress), 3000, 60, IHooks(inverseProxy));
        manager.initialize(inverseKey, uint160((uint256(1) << 96) * 1e6));
        modifyLiquidityRouter.modifyLiquidity(
            inverseKey,
            IPoolManager.ModifyLiquidityParams({
                tickLower: -887220, tickUpper: 887220, liquidityDelta: 1e20, salt: bytes32(0)
            }),
            bytes("")
        );

        (uint256 poolPrice, uint256 fairPrice,,) = inverseHook.getPegStatus(inverseKey);
        assertEq(fairPrice, 1e18);
        assertApproxEqAbs(poolPrice, fairPrice, 1e9);
    }

    function testExecutorSellsLukasWhenTwapIsOverPeg() public {
        bool sellLukasZeroForOne = address(lukas) < address(usdc);
        swapRouter.swap(
            key,
            IPoolManager.SwapParams({
                zeroForOne: !sellLukasZeroForOne,
                amountSpecified: -int256(100e6),
                sqrtPriceLimitX96: !sellLukasZeroForOne ? MIN_PRICE_LIMIT : MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            bytes("")
        );
        (uint256 priceAfterBuy, uint256 fairPrice,, bool overPeg) = hook.getPegStatus(key);
        assertTrue(overPeg, "buying LUKAS should move the pool above fair value");

        LukasRebalanceExecutor executor = new LukasRebalanceExecutor(
            key, hook, address(this), 100e18, 100e6, 100, 500, hook.MIN_TWAP_WINDOW(), 5 minutes
        );
        executor.setOperator(address(this), true);
        vault.setAuthorized(address(executor), true);
        executor.setPaused(false);
        vm.warp(block.timestamp + hook.MIN_TWAP_WINDOW());
        (uint256 twapPrice,) = hook.getTwapPrice(key, hook.MIN_TWAP_WINDOW());
        assertGt(twapPrice, fairPrice);

        uint256 supplyBefore = lukas.totalSupply();
        uint256 amountOut = executor.rebalance(key, 100e18);
        (uint256 priceAfterSell,,,) = hook.getPegStatus(key);
        assertGt(amountOut, 0);
        assertLt(priceAfterSell, priceAfterBuy, "executor sale should lower the pool price");
        assertGt(lukas.totalSupply(), supplyBefore, "the vault should mint LUKAS for the over-peg sale");
    }

    function _readPegStatus() private view returns (uint256, uint256, int256, bool) {
        return hook.getPegStatus(key);
    }

    function _findSalt(LukasHookProxyFactory factory_, address implementation_, bytes memory initializationCall)
        private
        view
        returns (bytes32)
    {
        bytes32 initCodeHash = factory_.proxyInitCodeHash(implementation_, initializationCall);
        for (uint256 nonce; nonce < MAX_SALT_ATTEMPTS; ++nonce) {
            bytes32 salt = keccak256(abi.encode(block.chainid, address(factory_), nonce));
            address candidate = address(
                uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(factory_), salt, initCodeHash))))
            );
            if ((uint160(candidate) & PERMISSION_MASK) == REQUIRED_PERMISSIONS) return salt;
        }
        revert("no valid hook permission salt found");
    }
}

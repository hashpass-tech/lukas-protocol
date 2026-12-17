// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency} from "v4-core/src/types/Currency.sol";
import {StateLibrary} from "v4-core/src/libraries/StateLibrary.sol";
import {TickMath} from "v4-core/src/libraries/TickMath.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {FixedPointMathLib} from "solmate/src/utils/FixedPointMathLib.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {LukasHook} from "../src/LukasHook.sol";
import {LukasToken} from "../src/LukasToken.sol";
import {StabilizerVault} from "../src/StabilizerVault.sol";
import {LatAmBasketIndex} from "../src/oracles/LatAmBasketIndex.sol";
import {LukasRebalanceExecutor} from "../src/LukasRebalanceExecutor.sol";
import {LukasTestLiquidityManager} from "../src/testing/LukasTestLiquidityManager.sol";
import {LukasLiquidityAmounts} from "../src/testing/LukasLiquidityAmounts.sol";

/// @notice Initializes a new hooked LUKAS/USDC pool, seeds a narrow testnet
///         position, and deploys the paused rebalance executor.
/// @dev Requires a finalized fresh basket, a new token/vault/hook deployment,
///      and a deployer who owns the vault. It never enables an executor operator.
contract DeployLukasSwapStack is Script {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using SafeERC20 for IERC20;

    uint256 private constant SEPOLIA_CHAIN_ID = 11_155_111;
    uint24 private constant POOL_FEE = 3_000;
    int24 private constant TICK_SPACING = 60;
    int24 private constant TICK_RANGE = 600;
    uint256 private constant Q192 = 1 << 192;

    function run() external {
        require(block.chainid == SEPOLIA_CHAIN_ID, "Sepolia only");
        address deployer = vm.envAddress("DEPLOYER_ADDRESS");
        IPoolManager poolManager = IPoolManager(vm.envAddress("LUKAS_POOL_MANAGER"));
        LatAmBasketIndex basket = LatAmBasketIndex(vm.envAddress("LUKAS_BASKET_INDEX"));
        StabilizerVault vault = StabilizerVault(payable(vm.envAddress("LUKAS_STABILIZER_VAULT")));
        LukasHook hook = LukasHook(payable(vm.envAddress("LUKAS_HOOK_PROXY")));
        LukasToken lukas = LukasToken(vm.envAddress("LUKAS_TOKEN"));
        IERC20 usdc = IERC20(vm.envAddress("LUKAS_USDC"));
        address hookOwner = vm.envAddress("LUKAS_HOOK_OWNER");
        address executorOwner = vm.envOr("LUKAS_EXECUTOR_OWNER", hookOwner);
        uint256 amountLukas = vm.envOr("LUKAS_INITIAL_LIQUIDITY_LUKAS", uint256(1_000e18));

        require(address(poolManager).code.length != 0, "PoolManager has no code");
        require(address(basket).code.length != 0 && basket.finalized(), "Basket is missing or unfinalized");
        require(!basket.hasStaleFeeds(), "Basket feeds are stale");
        require(address(hook).code.length != 0, "Hook proxy has no code");
        require(address(hook.poolManager()) == address(poolManager), "Hook uses another PoolManager");
        require(address(hook.basketIndex()) == address(basket), "Hook uses another basket");
        require(address(hook.stabilizerVault()) == address(vault), "Hook uses another vault");
        require(hook.lukasToken() == address(lukas) && hook.usdcToken() == address(usdc), "Hook token mismatch");
        require(address(vault.owner()) == deployer, "Deployer must own the vault to authorize the executor");
        require(address(vault.lukas()) == address(lukas) && vault.usdc() == address(usdc), "Vault token mismatch");
        require(address(vault.basketIndex()) == address(basket), "Vault uses another basket");
        require(amountLukas != 0, "Initial liquidity amount must be positive");

        uint256 fairPrice = basket.getLukasFairPriceInUSDC();
        require(fairPrice != 0, "Basket price is zero");
        uint256 amountUsdc = FullMath.mulDiv(amountLukas, fairPrice, 1e30);
        require(amountUsdc != 0, "Initial USDC amount rounds to zero");
        amountUsdc += amountUsdc / 100; // leave a 1% rounding buffer; unused tokens return to deployer.

        Currency currencyLukas = Currency.wrap(address(lukas));
        Currency currencyUsdc = Currency.wrap(address(usdc));
        bool lukasIsCurrency0 = address(lukas) < address(usdc);
        PoolKey memory key = PoolKey({
            currency0: lukasIsCurrency0 ? currencyLukas : currencyUsdc,
            currency1: lukasIsCurrency0 ? currencyUsdc : currencyLukas,
            fee: POOL_FEE,
            tickSpacing: TICK_SPACING,
            hooks: IHooks(address(hook))
        });
        PoolId poolId = key.toId();
        (uint160 existingSqrtPriceX96,,,) = poolManager.getSlot0(poolId);
        require(existingSqrtPriceX96 == 0, "Pool already initialized; inspect the existing pool before continuing");

        uint160 sqrtPriceX96 = _sqrtPriceForFairPrice(fairPrice, lukasIsCurrency0);
        int24 currentTick = TickMath.getTickAtSqrtPrice(sqrtPriceX96);
        int24 alignedTick = currentTick - (currentTick % TICK_SPACING);
        if (alignedTick > currentTick) alignedTick -= TICK_SPACING;
        int24 tickLower = alignedTick - TICK_RANGE;
        int24 tickUpper = alignedTick + TICK_RANGE;
        require(tickLower >= TickMath.MIN_TICK && tickUpper <= TickMath.MAX_TICK, "Invalid position range");

        uint160 sqrtLowerX96 = TickMath.getSqrtPriceAtTick(tickLower);
        uint160 sqrtUpperX96 = TickMath.getSqrtPriceAtTick(tickUpper);
        uint256 amount0 = lukasIsCurrency0 ? amountLukas : amountUsdc;
        uint256 amount1 = lukasIsCurrency0 ? amountUsdc : amountLukas;
        uint128 liquidity = LukasLiquidityAmounts.getLiquidityForAmounts(
            sqrtPriceX96, sqrtLowerX96, sqrtUpperX96, amount0, amount1
        );

        vm.startBroadcast();
        poolManager.initialize(key, sqrtPriceX96);

        LukasTestLiquidityManager liquidityManager =
            new LukasTestLiquidityManager(poolManager, key, deployer);
        IERC20(address(lukas)).forceApprove(address(liquidityManager), amountLukas);
        usdc.forceApprove(address(liquidityManager), amountUsdc);
        liquidityManager.modifyLiquidity(tickLower, tickUpper, int256(uint256(liquidity)), amount0, amount1);

        LukasRebalanceExecutor executor = new LukasRebalanceExecutor(
            key,
            hook,
            executorOwner,
            100e18,
            10e6,
            100,
            300,
            hook.MIN_TWAP_WINDOW(),
            1 hours
        );
        vault.setAuthorized(address(executor), true);
        vm.stopBroadcast();

        console.log("LUKAS/USDC PoolId:");
        console.logBytes32(PoolId.unwrap(poolId));
        console.log("Initial sqrtPriceX96:", uint256(sqrtPriceX96));
        console.log("Initial lower tick:", int256(tickLower));
        console.log("Initial upper tick:", int256(tickUpper));
        console.log("Initial liquidity:", uint256(liquidity));
        console.log("Test liquidity manager:", address(liquidityManager));
        console.log("Paused rebalance executor:", address(executor));
        console.log("Executor owner:", executorOwner);
        console.log("Executor operator enabled:", false);
        console.log("Wait for a full TWAP window before the first rebalance.");
    }

    function _sqrtPriceForFairPrice(uint256 fairPrice, bool lukasIsCurrency0) private pure returns (uint160) {
        uint256 rawPriceX30 = lukasIsCurrency0 ? fairPrice : FullMath.mulDiv(1e60, 1, fairPrice);
        uint256 ratioX192 = FullMath.mulDiv(rawPriceX30, Q192, 1e30);
        uint256 sqrtPrice = FixedPointMathLib.sqrt(ratioX192);
        require(sqrtPrice > TickMath.MIN_SQRT_PRICE && sqrtPrice < TickMath.MAX_SQRT_PRICE, "Price out of range");
        return uint160(sqrtPrice);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency} from "v4-core/src/types/Currency.sol";
import {BalanceDelta, BalanceDeltaLibrary} from "v4-core/src/types/BalanceDelta.sol";
import {StateLibrary} from "v4-core/src/libraries/StateLibrary.sol";
import {TickMath} from "v4-core/src/libraries/TickMath.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {LukasHook} from "../src/LukasHook.sol";
import {ILatAmBasketIndex} from "../src/interfaces/ILatAmBasketIndex.sol";

interface IPoolSwapTest {
    struct TestSettings {
        bool takeClaims;
        bool settleUsingBurn;
    }

    function manager() external view returns (IPoolManager);

    function swap(
        PoolKey memory key,
        IPoolManager.SwapParams memory params,
        TestSettings memory testSettings,
        bytes memory hookData
    ) external payable returns (BalanceDelta delta);
}

/// @notice Performs a bounded Sepolia swap through Uniswap's deployed
///         PoolSwapTest helper and checks minimum output in the same call.
contract SwapLukasPoolTest is Script {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using BalanceDeltaLibrary for BalanceDelta;
    using SafeERC20 for IERC20;

    uint256 private constant SEPOLIA_CHAIN_ID = 11_155_111;
    uint24 private constant POOL_FEE = 3_000;
    int24 private constant TICK_SPACING = 60;
    uint256 private constant MAX_SLIPPAGE_BPS = 500;

    function run() external {
        require(block.chainid == SEPOLIA_CHAIN_ID, "Sepolia only");
        IPoolManager poolManager = IPoolManager(vm.envAddress("LUKAS_POOL_MANAGER"));
        LukasHook hook = LukasHook(payable(vm.envAddress("LUKAS_HOOK_PROXY")));
        address lukas = vm.envAddress("LUKAS_TOKEN");
        address usdc = vm.envAddress("LUKAS_USDC");
        IPoolSwapTest swapTest = IPoolSwapTest(vm.envAddress("LUKAS_POOL_SWAP_TEST"));
        bool sellLukas = vm.envOr("LUKAS_SWAP_SELL_LUKAS", true);
        uint256 defaultAmount = sellLukas ? 1e18 : 1e6;
        uint256 amountIn = vm.envOr("LUKAS_SWAP_AMOUNT", defaultAmount);

        require(address(poolManager).code.length != 0, "PoolManager has no code");
        require(address(hook).code.length != 0, "Hook proxy has no code");
        require(address(swapTest).code.length != 0, "PoolSwapTest has no code");
        require(address(swapTest.manager()) == address(poolManager), "PoolSwapTest uses another PoolManager");
        require(address(hook.poolManager()) == address(poolManager), "Hook uses another PoolManager");
        require(hook.lukasToken() == lukas && hook.usdcToken() == usdc, "Hook token mismatch");
        require(amountIn != 0 && amountIn <= uint256(type(int256).max), "Invalid exact input amount");

        Currency currencyLukas = Currency.wrap(lukas);
        Currency currencyUsdc = Currency.wrap(usdc);
        bool lukasIsCurrency0 = lukas < usdc;
        PoolKey memory key = PoolKey({
            currency0: lukasIsCurrency0 ? currencyLukas : currencyUsdc,
            currency1: lukasIsCurrency0 ? currencyUsdc : currencyLukas,
            fee: POOL_FEE,
            tickSpacing: TICK_SPACING,
            hooks: IHooks(address(hook))
        });
        (uint160 sqrtPriceX96,,,) = poolManager.getSlot0(key.toId());
        require(sqrtPriceX96 != 0, "Hooked LUKAS/USDC pool is not initialized");

        Currency input = sellLukas ? currencyLukas : currencyUsdc;
        bool zeroForOne = key.currency0 == input;
        uint256 minAmountOut = vm.envOr("LUKAS_SWAP_MIN_OUT", uint256(0));
        if (minAmountOut == 0) {
            ILatAmBasketIndex basket = hook.basketIndex();
            require(!basket.hasStaleFeeds(), "Basket feeds are stale; set a reviewed minimum output after refresh");
            uint256 fairPrice = basket.getLukasFairPriceInUSDC();
            uint256 referenceOutput = sellLukas
                ? FullMath.mulDiv(amountIn, fairPrice, 1e30)
                : FullMath.mulDiv(amountIn, 1e30, fairPrice);
            minAmountOut = FullMath.mulDiv(referenceOutput, 10_000 - MAX_SLIPPAGE_BPS, 10_000);
        }
        require(minAmountOut != 0, "Minimum output must be positive");

        IPoolManager.SwapParams memory params = IPoolManager.SwapParams({
            zeroForOne: zeroForOne,
            amountSpecified: -int256(amountIn),
            sqrtPriceLimitX96: zeroForOne ? TickMath.MIN_SQRT_PRICE + 1 : TickMath.MAX_SQRT_PRICE - 1
        });
        address inputToken = Currency.unwrap(input);
        vm.startBroadcast();
        IERC20(inputToken).forceApprove(address(swapTest), amountIn);
        BalanceDelta delta = swapTest.swap(
            key,
            params,
            IPoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            bytes("")
        );
        int128 signedOutput = zeroForOne ? delta.amount1() : delta.amount0();
        require(signedOutput > 0 && uint256(uint128(signedOutput)) >= minAmountOut, "Swap output below minimum");
        vm.stopBroadcast();

        console.log("LUKAS/USDC exact-input smoke swap succeeded.");
        console.log("Sold LUKAS:", sellLukas);
        console.log("Amount in:", amountIn);
        console.log("Amount out:", uint256(uint128(signedOutput)));
        console.log("Minimum output:", minAmountOut);
        console.log("PoolId:");
        console.logBytes32(PoolId.unwrap(key.toId()));
    }
}

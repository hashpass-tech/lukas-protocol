// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Test} from "forge-std/Test.sol";
import {Deployers} from "v4-core/test/utils/Deployers.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency} from "v4-core/src/types/Currency.sol";
import {MockERC20} from "solmate/src/test/utils/mocks/MockERC20.sol";
import {LukasTestLiquidityManager} from "../src/testing/LukasTestLiquidityManager.sol";
import {LukasLiquidityAmounts} from "../src/testing/LukasLiquidityAmounts.sol";

contract LukasLiquidityAmountsHarness {
    function quote(uint160 price, uint160 lower, uint160 upper, uint256 amount0, uint256 amount1)
        external
        pure
        returns (uint128)
    {
        return LukasLiquidityAmounts.getLiquidityForAmounts(price, lower, upper, amount0, amount1);
    }
}

contract LukasTestLiquidityManagerTest is Test, Deployers {
    using PoolIdLibrary for PoolKey;

    uint256 private constant Q96 = 1 << 96;
    MockERC20 private token0;
    MockERC20 private token1;
    LukasTestLiquidityManager private liquidityManager;

    function setUp() public {
        deployFreshManagerAndRouters();
        token0 = new MockERC20("Token 0", "T0", 18);
        token1 = new MockERC20("Token 1", "T1", 18);
        Currency currencyA = Currency.wrap(address(token0));
        Currency currencyB = Currency.wrap(address(token1));
        (Currency currency0, Currency currency1) = address(token0) < address(token1)
            ? (currencyA, currencyB)
            : (currencyB, currencyA);
        key = PoolKey(currency0, currency1, 3000, 60, IHooks(address(0)));
        manager.initialize(key, uint160(Q96));
        liquidityManager = new LukasTestLiquidityManager(manager, key, address(this));

        token0.mint(address(this), 1e30);
        token1.mint(address(this), 1e30);
        token0.approve(address(liquidityManager), type(uint256).max);
        token1.approve(address(liquidityManager), type(uint256).max);
    }

    function testOwnerCanAddAndRemoveItsPosition() public {
        int256 liquidityDelta = 1e18;
        uint256 token0Before = token0.balanceOf(address(this));
        uint256 token1Before = token1.balanceOf(address(this));

        liquidityManager.modifyLiquidity(-600, 600, liquidityDelta, 1e24, 1e24);
        uint256 token0AfterAdd = token0.balanceOf(address(this));
        uint256 token1AfterAdd = token1.balanceOf(address(this));
        assertLt(token0AfterAdd, token0Before);
        assertLt(token1AfterAdd, token1Before);

        liquidityManager.modifyLiquidity(-600, 600, -liquidityDelta, 0, 0);
        assertGt(token0.balanceOf(address(this)), token0AfterAdd);
        assertGt(token1.balanceOf(address(this)), token1AfterAdd);
    }

    function testOnlyOwnerCanChangeLiquidity() public {
        vm.prank(address(0xBEEF));
        vm.expectRevert(LukasTestLiquidityManager.Unauthorized.selector);
        liquidityManager.modifyLiquidity(-600, 600, 1e18, 1e24, 1e24);
    }

    function testLiquidityMathUsesBothTokenBudgets() public {
        LukasLiquidityAmountsHarness harness = new LukasLiquidityAmountsHarness();
        uint128 liquidity = harness.quote(uint160(Q96), uint160(Q96 / 2), uint160(Q96 * 2), 1e18, 1e18);
        assertEq(liquidity, 2e18);
    }

    function testLiquidityMathRejectsPriceOutsideRange() public {
        LukasLiquidityAmountsHarness harness = new LukasLiquidityAmountsHarness();
        vm.expectRevert(LukasLiquidityAmounts.InvalidPriceRange.selector);
        harness.quote(uint160(Q96), uint160(Q96), uint160(Q96 * 2), 1e18, 1e18);
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolId, PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency, CurrencyLibrary} from "v4-core/src/types/Currency.sol";
import {BalanceDelta, BalanceDeltaLibrary} from "v4-core/src/types/BalanceDelta.sol";
import {StateLibrary} from "v4-core/src/libraries/StateLibrary.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @notice Owner-controlled, testnet-only position manager for the LUKAS v4 pool.
/// @dev Unlike Uniswap's public PoolModifyLiquidityTest helper, this contract
///      owns its position and restricts additions, removals, and withdrawals.
contract LukasTestLiquidityManager is IUnlockCallback {
    using PoolIdLibrary for PoolKey;
    using BalanceDeltaLibrary for BalanceDelta;
    using CurrencyLibrary for Currency;
    using SafeERC20 for IERC20;
    using StateLibrary for IPoolManager;

    error Unauthorized();
    error InvalidConfiguration();
    error InvalidPool();
    error InvalidPosition();
    error AmountExceedsLimit();
    error InvalidUnlockCallback();

    event LiquidityChanged(int24 tickLower, int24 tickUpper, int256 liquidityDelta, int128 amount0, int128 amount1);
    event OwnershipTransferred(address indexed oldOwner, address indexed newOwner);

    struct CallbackData {
        IPoolManager.ModifyLiquidityParams params;
        uint256 maxAmount0;
        uint256 maxAmount1;
    }

    IPoolManager public immutable poolManager;
    PoolId public immutable poolId;
    Currency public immutable currency0;
    Currency public immutable currency1;
    IHooks private immutable hook;
    uint24 public immutable fee;
    int24 public immutable tickSpacing;
    address public owner;
    bool private inUnlock;

    constructor(IPoolManager manager_, PoolKey memory key_, address owner_) {
        if (
            address(manager_).code.length == 0 || owner_ == address(0) || key_.tickSpacing <= 0
                || Currency.unwrap(key_.currency0) == address(0) || Currency.unwrap(key_.currency1) == address(0)
                || Currency.unwrap(key_.currency0) >= Currency.unwrap(key_.currency1)
        ) revert InvalidConfiguration();
        (uint160 sqrtPriceX96,,,) = manager_.getSlot0(key_.toId());
        if (sqrtPriceX96 == 0) revert InvalidPool();

        poolManager = manager_;
        poolId = key_.toId();
        currency0 = key_.currency0;
        currency1 = key_.currency1;
        hook = key_.hooks;
        fee = key_.fee;
        tickSpacing = key_.tickSpacing;
        owner = owner_;
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    /// @notice Add or remove this contract's single test position.
    /// @dev Positive liquidity deltas pull bounded token amounts from the owner.
    ///      Negative deltas and zero-delta fee collection send proceeds to owner.
    function modifyLiquidity(
        int24 tickLower,
        int24 tickUpper,
        int256 liquidityDelta,
        uint256 maxAmount0,
        uint256 maxAmount1
    ) external onlyOwner returns (BalanceDelta delta) {
        if (
            inUnlock || tickLower >= tickUpper || tickLower % tickSpacing != 0 || tickUpper % tickSpacing != 0
                || liquidityDelta == type(int256).min
        ) revert InvalidPosition();

        uint256 balance0Before = IERC20(Currency.unwrap(currency0)).balanceOf(address(this));
        uint256 balance1Before = IERC20(Currency.unwrap(currency1)).balanceOf(address(this));
        if (liquidityDelta > 0) {
            if (maxAmount0 == 0 || maxAmount1 == 0) revert InvalidConfiguration();
            IERC20(Currency.unwrap(currency0)).safeTransferFrom(msg.sender, address(this), maxAmount0);
            IERC20(Currency.unwrap(currency1)).safeTransferFrom(msg.sender, address(this), maxAmount1);
        }

        inUnlock = true;
        bytes memory result = poolManager.unlock(
            abi.encode(
                CallbackData({
                    params: IPoolManager.ModifyLiquidityParams({
                        tickLower: tickLower,
                        tickUpper: tickUpper,
                        liquidityDelta: liquidityDelta,
                        salt: bytes32(0)
                    }),
                    maxAmount0: maxAmount0,
                    maxAmount1: maxAmount1
                })
            )
        );
        inUnlock = false;
        delta = abi.decode(result, (BalanceDelta));

        uint256 balance0After = IERC20(Currency.unwrap(currency0)).balanceOf(address(this));
        uint256 balance1After = IERC20(Currency.unwrap(currency1)).balanceOf(address(this));
        if (balance0After > balance0Before) {
            IERC20(Currency.unwrap(currency0)).safeTransfer(owner, balance0After - balance0Before);
        }
        if (balance1After > balance1Before) {
            IERC20(Currency.unwrap(currency1)).safeTransfer(owner, balance1After - balance1Before);
        }
        emit LiquidityChanged(tickLower, tickUpper, liquidityDelta, delta.amount0(), delta.amount1());
    }

    function unlockCallback(bytes calldata rawData) external override returns (bytes memory) {
        if (msg.sender != address(poolManager) || !inUnlock) revert InvalidUnlockCallback();
        CallbackData memory data = abi.decode(rawData, (CallbackData));
        (BalanceDelta delta,) = poolManager.modifyLiquidity(_poolKey(), data.params, bytes(""));

        _settleOrTake(currency0, delta.amount0(), data.maxAmount0);
        _settleOrTake(currency1, delta.amount1(), data.maxAmount1);
        return abi.encode(delta);
    }

    function withdrawToken(address token, address recipient, uint256 amount) external onlyOwner {
        if (recipient == address(0) || (token != Currency.unwrap(currency0) && token != Currency.unwrap(currency1))) {
            revert InvalidConfiguration();
        }
        IERC20(token).safeTransfer(recipient, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidConfiguration();
        address previous = owner;
        owner = newOwner;
        emit OwnershipTransferred(previous, newOwner);
    }

    function _settleOrTake(Currency currency, int128 delta, uint256 maxAmount) private {
        address token = Currency.unwrap(currency);
        if (delta < 0) {
            uint256 owed = uint256(-int256(delta));
            if (owed > maxAmount) revert AmountExceedsLimit();
            poolManager.sync(currency);
            IERC20(token).safeTransfer(address(poolManager), owed);
            poolManager.settle();
        } else if (delta > 0) {
            poolManager.take(currency, owner, uint256(uint128(delta)));
        }
    }

    function _poolKey() private view returns (PoolKey memory) {
        return PoolKey({
            currency0: currency0,
            currency1: currency1,
            fee: fee,
            tickSpacing: tickSpacing,
            hooks: hook
        });
    }
}

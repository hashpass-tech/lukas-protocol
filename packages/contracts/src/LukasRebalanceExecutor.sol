// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {IUnlockCallback} from "v4-core/src/interfaces/callback/IUnlockCallback.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {Currency, CurrencyLibrary} from "v4-core/src/types/Currency.sol";
import {BalanceDelta, BalanceDeltaLibrary} from "v4-core/src/types/BalanceDelta.sol";
import {StateLibrary} from "v4-core/src/libraries/StateLibrary.sol";
import {TickMath} from "v4-core/src/libraries/TickMath.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {LukasHook} from "./LukasHook.sol";
import {ILatAmBasketIndex} from "./interfaces/ILatAmBasketIndex.sol";
import {IStabilizerVault} from "./interfaces/IStabilizerVault.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @title LukasRebalanceExecutor
/// @notice Bounded keeper executor for a single LUKAS/USDC v4 pool.
/// @dev The hook records a price signal; an authorized keeper calls this
///      contract separately. Trades use exact input, hook-recorded TWAP, fresh
///      basket feeds, per-token caps, a cooldown, and an oracle-derived minOut.
contract LukasRebalanceExecutor is IUnlockCallback {
    using SafeERC20 for IERC20;
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;
    using CurrencyLibrary for Currency;
    using BalanceDeltaLibrary for BalanceDelta;

    uint32 public constant MIN_COOLDOWN = 1 minutes;
    uint16 public constant MAX_SLIPPAGE_BPS = 500;

    IPoolManager public immutable poolManager;
    LukasHook public immutable hook;
    PoolId public immutable poolId;
    address public immutable lukasToken;
    address public immutable usdcToken;
    address public owner;
    uint32 public twapWindow;
    uint32 public cooldownSeconds;
    uint16 public minDeviationBps;
    uint16 public maxSlippageBps;
    uint256 public maxLukasAmountIn;
    uint256 public maxUsdcAmountIn;
    uint256 public lastExecutionTime;
    bool public paused;
    bool private inExecution;
    address private activeOperator;
    mapping(address => bool) public operators;

    struct CallbackData {
        PoolKey key;
        IPoolManager.SwapParams params;
        address operator;
        uint256 minAmountOut;
    }

    event OperatorUpdated(address indexed operator, bool enabled);
    event LimitsUpdated(
        uint256 maxLukasAmountIn,
        uint256 maxUsdcAmountIn,
        uint16 minDeviationBps,
        uint16 maxSlippageBps,
        uint32 twapWindow,
        uint32 cooldownSeconds
    );
    event RebalanceExecuted(
        PoolId indexed poolId,
        address indexed operator,
        bool soldLukas,
        uint256 amountIn,
        uint256 amountOut,
        uint256 twapPrice,
        uint256 fairPrice
    );
    event TreasuryWithdrawal(address indexed token, address indexed recipient, uint256 amount);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event PauseStateUpdated(bool paused);

    error Unauthorized();
    error InvalidConfiguration();
    error InvalidPool();
    error StaleBasketPrice();
    error BasketVersionMismatch();
    error DeviationTooSmall();
    error WrongTradeDirection();
    error ExceedsTradeLimit();
    error CooldownActive();
    error InsufficientOutput(uint256 actual, uint256 minimum);
    error InvalidUnlockCallback();
    error InvalidSwapDelta();
    error TransferFailed();
    error Paused();

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyOperator() {
        if (!operators[msg.sender]) revert Unauthorized();
        _;
    }

    constructor(
        PoolKey memory key,
        LukasHook hook_,
        address initialOwner,
        uint256 maxLukasAmountIn_,
        uint256 maxUsdcAmountIn_,
        uint16 minDeviationBps_,
        uint16 maxSlippageBps_,
        uint32 twapWindow_,
        uint32 cooldownSeconds_
    ) {
        if (
            address(hook_) == address(0) || initialOwner == address(0) || address(key.hooks) != address(hook_)
                || minDeviationBps_ == 0 || maxSlippageBps_ > MAX_SLIPPAGE_BPS || cooldownSeconds_ < MIN_COOLDOWN
                || twapWindow_ < hook_.MIN_TWAP_WINDOW() || twapWindow_ > hook_.MAX_TWAP_WINDOW()
        ) revert InvalidConfiguration();

        address lukas = hook_.lukasToken();
        address usdc = hook_.usdcToken();
        address token0 = Currency.unwrap(key.currency0);
        address token1 = Currency.unwrap(key.currency1);
        if (!((token0 == lukas && token1 == usdc) || (token0 == usdc && token1 == lukas))) {
            revert InvalidPool();
        }

        IPoolManager manager_ = hook_.poolManager();
        if (address(manager_).code.length == 0) revert InvalidPool();
        poolManager = manager_;
        hook = hook_;
        poolId = key.toId();
        lukasToken = lukas;
        usdcToken = usdc;
        owner = initialOwner;
        maxLukasAmountIn = maxLukasAmountIn_;
        maxUsdcAmountIn = maxUsdcAmountIn_;
        minDeviationBps = minDeviationBps_;
        maxSlippageBps = maxSlippageBps_;
        twapWindow = twapWindow_;
        cooldownSeconds = cooldownSeconds_;
        paused = true;
        emit PauseStateUpdated(true);
    }

    function setOperator(address operator, bool enabled) external onlyOwner {
        if (operator == address(0)) revert InvalidConfiguration();
        operators[operator] = enabled;
        emit OperatorUpdated(operator, enabled);
    }

    function setPaused(bool paused_) external onlyOwner {
        paused = paused_;
        emit PauseStateUpdated(paused_);
    }

    function setLimits(
        uint256 maxLukasAmountIn_,
        uint256 maxUsdcAmountIn_,
        uint16 minDeviationBps_,
        uint16 maxSlippageBps_,
        uint32 twapWindow_,
        uint32 cooldownSeconds_
    ) external onlyOwner {
        if (
            minDeviationBps_ == 0 || maxSlippageBps_ > MAX_SLIPPAGE_BPS || twapWindow_ < hook.MIN_TWAP_WINDOW()
                || twapWindow_ > hook.MAX_TWAP_WINDOW() || cooldownSeconds_ < MIN_COOLDOWN
        ) revert InvalidConfiguration();
        maxLukasAmountIn = maxLukasAmountIn_;
        maxUsdcAmountIn = maxUsdcAmountIn_;
        minDeviationBps = minDeviationBps_;
        maxSlippageBps = maxSlippageBps_;
        twapWindow = twapWindow_;
        cooldownSeconds = cooldownSeconds_;
        emit LimitsUpdated(
            maxLukasAmountIn_, maxUsdcAmountIn_, minDeviationBps_, maxSlippageBps_, twapWindow_, cooldownSeconds_
        );
    }

    /// @notice Trade only after the hook-recorded TWAP crosses the configured deviation.
    /// @param amountIn Exact input amount denominated in LUKAS or USDC according to direction.
    function rebalance(PoolKey calldata key, uint256 amountIn) external onlyOperator returns (uint256 amountOut) {
        if (paused) revert Paused();
        if (inExecution) revert InvalidUnlockCallback();
        if (PoolId.unwrap(key.toId()) != PoolId.unwrap(poolId) || address(key.hooks) != address(hook)) {
            revert InvalidPool();
        }
        ILatAmBasketIndex currentBasketIndex = hook.basketIndex();
        if (currentBasketIndex.hasStaleFeeds()) revert StaleBasketPrice();
        IStabilizerVault vault = IStabilizerVault(address(hook.stabilizerVault()));
        if (address(hook.stabilizerVault().basketIndex()) != address(currentBasketIndex)) {
            revert BasketVersionMismatch();
        }
        if (block.timestamp < lastExecutionTime + cooldownSeconds) revert CooldownActive();

        (uint256 twapPrice,) = hook.getTwapPrice(key, twapWindow);
        uint256 fairPrice = currentBasketIndex.getLukasFairPriceInUSDC();
        if (fairPrice == 0) revert InvalidConfiguration();
        bool sellLukas = twapPrice > fairPrice;
        uint256 deviationBps =
            FullMath.mulDiv(sellLukas ? twapPrice - fairPrice : fairPrice - twapPrice, 10_000, fairPrice);
        if (deviationBps < minDeviationBps) revert DeviationTooSmall();

        Currency lukasCurrency = Currency.wrap(lukasToken);
        Currency inputCurrency = sellLukas ? lukasCurrency : Currency.wrap(usdcToken);
        if (
            amountIn == 0 || amountIn > uint256(type(int256).max)
                || amountIn > (sellLukas ? maxLukasAmountIn : maxUsdcAmountIn)
        ) {
            revert ExceedsTradeLimit();
        }

        bool zeroForOne = key.currency0 == inputCurrency;
        IPoolManager.SwapParams memory params = IPoolManager.SwapParams({
            zeroForOne: zeroForOne,
            amountSpecified: -int256(amountIn),
            sqrtPriceLimitX96: zeroForOne ? TickMath.MIN_SQRT_PRICE + 1 : TickMath.MAX_SQRT_PRICE - 1
        });
        uint256 referenceOutput =
            sellLukas ? FullMath.mulDiv(amountIn, fairPrice, 1e30) : FullMath.mulDiv(amountIn, 1e30, fairPrice);
        if (referenceOutput == 0) revert ExceedsTradeLimit();
        uint256 minAmountOut = FullMath.mulDiv(referenceOutput, 10_000 - maxSlippageBps, 10_000);

        inExecution = true;
        activeOperator = msg.sender;
        if (sellLukas) {
            // Minting and selling are atomic: any pool failure reverts the mint.
            vault.stabilizeMint(amountIn, address(this));
        } else {
            // Draw bounded treasury collateral; it is returned atomically with
            // the purchased LUKAS burn below.
            vault.releaseCollateral(usdcToken, address(this), amountIn);
        }

        bytes memory result = poolManager.unlock(
            abi.encode(CallbackData({key: key, params: params, operator: msg.sender, minAmountOut: minAmountOut}))
        );

        BalanceDelta delta = abi.decode(result, (BalanceDelta));
        amountOut = _amountOut(delta, zeroForOne);

        if (sellLukas) {
            IERC20(usdcToken).safeTransfer(address(vault), amountOut);
        } else {
            IERC20(lukasToken).safeTransfer(address(vault), amountOut);
            vault.stabilizeBuyback(amountOut);
        }

        inExecution = false;
        activeOperator = address(0);
        lastExecutionTime = block.timestamp;
        emit RebalanceExecuted(poolId, msg.sender, sellLukas, amountIn, amountOut, twapPrice, fairPrice);
    }

    function unlockCallback(bytes calldata rawData) external override returns (bytes memory) {
        if (msg.sender != address(poolManager) || !inExecution) revert InvalidUnlockCallback();
        CallbackData memory data = abi.decode(rawData, (CallbackData));
        if (
            data.operator != activeOperator || PoolId.unwrap(data.key.toId()) != PoolId.unwrap(poolId)
                || address(data.key.hooks) != address(hook)
        ) revert InvalidUnlockCallback();

        BalanceDelta delta = poolManager.swap(data.key, data.params, bytes(""));
        int128 amount0 = delta.amount0();
        int128 amount1 = delta.amount1();
        if (amount0 == 0 || amount1 == 0 || (amount0 < 0) == (amount1 < 0)) revert InvalidSwapDelta();

        if (amount0 < 0) _settle(data.key.currency0, uint256(-int256(amount0)));
        else poolManager.take(data.key.currency0, address(this), uint256(uint128(amount0)));
        if (amount1 < 0) _settle(data.key.currency1, uint256(-int256(amount1)));
        else poolManager.take(data.key.currency1, address(this), uint256(uint128(amount1)));

        uint256 amountOut = _amountOut(delta, data.params.zeroForOne);
        if (amountOut < data.minAmountOut) revert InsufficientOutput(amountOut, data.minAmountOut);
        return abi.encode(delta);
    }

    function withdrawToken(address token, address recipient, uint256 amount) external onlyOwner {
        if (recipient == address(0) || (token != lukasToken && token != usdcToken)) {
            revert TransferFailed();
        }
        Currency.wrap(token).transfer(recipient, amount);
        emit TreasuryWithdrawal(token, recipient, amount);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidConfiguration();
        address previousOwner = owner;
        owner = newOwner;
        emit OwnershipTransferred(previousOwner, newOwner);
    }

    function _settle(Currency currency, uint256 amount) private {
        if (currency.isAddressZero()) revert InvalidPool();
        poolManager.sync(currency);
        currency.transfer(address(poolManager), amount);
        poolManager.settle();
    }

    function _amountOut(BalanceDelta delta, bool zeroForOne) private pure returns (uint256) {
        int128 amountOutSigned = zeroForOne ? delta.amount1() : delta.amount0();
        if (amountOutSigned <= 0) revert InvalidSwapDelta();
        return uint256(uint128(amountOutSigned));
    }

    /// @notice Current index is read through the hook so an approved basket
    ///         version change cannot leave the keeper pricing against old data.
    function basketIndex() external view returns (ILatAmBasketIndex) {
        return hook.basketIndex();
    }
}

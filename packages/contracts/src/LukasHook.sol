// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {BaseHook} from "./periphery/utils/BaseHook.sol";
import {Hooks} from "v4-core/src/libraries/Hooks.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";
import {PoolKey} from "v4-core/src/types/PoolKey.sol";
import {PoolId, PoolIdLibrary} from "v4-core/src/types/PoolId.sol";
import {BalanceDelta, BalanceDeltaLibrary} from "v4-core/src/types/BalanceDelta.sol";
import {BeforeSwapDelta, BeforeSwapDeltaLibrary} from "v4-core/src/types/BeforeSwapDelta.sol";
import {Currency} from "v4-core/src/types/Currency.sol";
import {StateLibrary} from "v4-core/src/libraries/StateLibrary.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {TickMath} from "v4-core/src/libraries/TickMath.sol";
import {Initializable} from "@openzeppelin/contracts/proxy/utils/Initializable.sol";
import {UUPSUpgradeable} from "@openzeppelin/contracts/proxy/utils/UUPSUpgradeable.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {ILatAmBasketIndex} from "./interfaces/ILatAmBasketIndex.sol";
import {StabilizerVault} from "./StabilizerVault.sol";

/// @title LukasHook
/// @notice Upgradeable Uniswap v4 hook for LUKAS/USDC price observation.
/// @dev Deploy the implementation behind an ERC-1967 proxy at an address whose
///      low 14 bits exactly match `getHookPermissions()`. The proxy is the hook
///      address stored in the immutable PoolKey. Upgrades preserve that address
///      and therefore preserve the PoolKey permissions.
contract LukasHook is BaseHook, Initializable, UUPSUpgradeable {
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;

    // ERC-7201: keccak256(abi.encode(uint256(keccak256("lukas.storage.LukasHook")) - 1)) & ~bytes32(uint256(0xff))
    bytes32 private constant LUKAS_HOOK_STORAGE = 0xf018f80e860a85aa49d50edca1c731b685d2a631e0fccc83939dd52a3ff01700;
    // Keep the original 64-entry ring in place for proxy storage compatibility.
    // The appended history ring holds over 30 minutes even with one observation
    // per second (timestamps are deduplicated within each second).
    uint8 private constant LEGACY_OBSERVATION_CAPACITY = 64;
    uint16 private constant OBSERVATION_HISTORY_CAPACITY = 2048;
    uint32 public constant MIN_TWAP_WINDOW = 30 minutes;
    uint32 public constant MAX_TWAP_WINDOW = 7 days;

    struct Observation {
        uint32 timestamp;
        int56 tickCumulative;
        int24 tick;
    }

    struct PoolObservations {
        Observation[64] observations;
        uint32 lastTimestamp;
        int56 tickCumulative;
        int24 lastTick;
        uint8 nextIndex;
        uint8 count;
        // Append-only extension: do not reorder or resize the legacy fields above.
        Observation[2048] history;
        uint16 historyNextIndex;
        uint16 historyCount;
    }

    /// @custom:storage-location erc7201:lukas.storage.LukasHook
    struct HookStorage {
        ILatAmBasketIndex basketIndex;
        StabilizerVault stabilizerVault;
        address lukasToken;
        address usdcToken;
        address owner;
        uint16 minDeviationBps;
        mapping(PoolId => PoolObservations) poolObservations;
    }

    error InvalidPool();
    error InvalidFairPrice();
    error Unauthorized();
    error InvalidOwner();
    error InvalidConfiguration();
    error InvalidTokenDecimals();
    error DeviationOverflow();
    error AutomaticExecutionDisabled();
    error InvalidTwapWindow();
    error InsufficientTwapHistory();
    error IncompatibleUpgrade(address implementation);

    event PegDeviation(uint256 poolPrice, uint256 fairPrice, int256 deviationBps, bool isOverPeg);
    event RebalanceSuggested(
        PoolId indexed poolId, bool isOverPeg, uint256 poolPrice, uint256 fairPrice, uint256 deviationBps
    );
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event MinimumDeviationUpdated(uint16 previousBps, uint16 newBps);
    event TickObservationRecorded(PoolId indexed poolId, uint32 timestamp, int24 tick);
    event OracleObservationUnavailable(PoolId indexed poolId, uint256 poolPrice);
    event BasketIndexUpdated(address indexed previousIndex, address indexed newIndex);

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor(IPoolManager _poolManager) BaseHook(_poolManager, false) {
        if (address(_poolManager) == address(0)) revert InvalidConfiguration();
        _disableInitializers();
    }

    /// @notice Initialize proxy storage atomically during proxy deployment.
    function initialize(
        address basketIndex_,
        address stabilizerVault_,
        address lukasToken_,
        address usdcToken_,
        address initialOwner_
    ) external initializer {
        if (
            basketIndex_ == address(0) || stabilizerVault_ == address(0) || lukasToken_ == address(0)
                || usdcToken_ == address(0) || initialOwner_ == address(0) || lukasToken_ == usdcToken_
        ) revert InvalidConfiguration();
        if (IERC20Metadata(lukasToken_).decimals() != 18 || IERC20Metadata(usdcToken_).decimals() != 6) {
            revert InvalidTokenDecimals();
        }

        HookStorage storage $ = _hookStorage();
        $.basketIndex = ILatAmBasketIndex(basketIndex_);
        $.stabilizerVault = StabilizerVault(payable(stabilizerVault_));
        $.lukasToken = lukasToken_;
        $.usdcToken = usdcToken_;
        $.owner = initialOwner_;
        $.minDeviationBps = 100; // 1%; a keeper still must validate a TWAP before trading.
        emit OwnershipTransferred(address(0), initialOwner_);
    }

    function getHookPermissions() public pure override returns (Hooks.Permissions memory) {
        return Hooks.Permissions({
            beforeInitialize: true,
            afterInitialize: false,
            beforeAddLiquidity: false,
            afterAddLiquidity: false,
            beforeRemoveLiquidity: false,
            afterRemoveLiquidity: false,
            beforeSwap: false,
            afterSwap: true,
            beforeDonate: false,
            afterDonate: false,
            beforeSwapReturnDelta: false,
            afterSwapReturnDelta: false,
            afterAddLiquidityReturnDelta: false,
            afterRemoveLiquidityReturnDelta: false
        });
    }

    function validateHookAddress(BaseHook hook) internal pure override {
        Hooks.validateHookPermissions(hook, getHookPermissions());
    }

    function _beforeInitialize(address, PoolKey calldata key, uint160 sqrtPriceX96) internal override returns (bytes4) {
        _validatePair(key);
        _initializeObservations(key.toId(), TickMath.getTickAtSqrtPrice(sqrtPriceX96));
        return BaseHook.beforeInitialize.selector;
    }

    function _afterSwap(address, PoolKey calldata key, IPoolManager.SwapParams calldata, BalanceDelta, bytes calldata)
        internal
        override
        returns (bytes4, int128)
    {
        _recordCurrentObservation(key);
        uint256 poolPrice = _getPoolPrice(key);
        try _hookStorage().basketIndex.getLukasFairPriceInUSDC() returns (uint256 fairPrice) {
            if (fairPrice == 0) {
                emit OracleObservationUnavailable(key.toId(), poolPrice);
            } else {
                (int256 deviationBps, bool isOverPeg) = _calculateDeviation(poolPrice, fairPrice);
                uint256 absoluteDeviation = deviationBps < 0 ? uint256(-deviationBps) : uint256(deviationBps);

                emit PegDeviation(poolPrice, fairPrice, deviationBps, isOverPeg);
                if (absoluteDeviation >= _hookStorage().minDeviationBps) {
                    emit RebalanceSuggested(key.toId(), isOverPeg, poolPrice, fairPrice, absoluteDeviation);
                }
            }
        } catch {
            // Oracle outages must not disable permissionless pool swaps. The
            // separate executor still fails closed when basket data is stale.
            emit OracleObservationUnavailable(key.toId(), poolPrice);
        }

        // The hook only reports. A separate keeper/executor must check the
        // basket feed freshness and a TWAP before executing a bounded trade.
        return (BaseHook.afterSwap.selector, 0);
    }

    function _getPoolPrice(PoolKey calldata key) internal view returns (uint256) {
        _validatePair(key);
        PoolId poolId = key.toId();
        (uint160 sqrtPriceX96,,,) = poolManager.getSlot0(poolId);

        // token1/token0 in raw units, scaled by 1e30. Using a scaled divisor
        // avoids overflowing sqrtPriceX96 squared while preserving precision.
        uint256 rawPriceX30 = FullMath.mulDiv(uint256(sqrtPriceX96), uint256(sqrtPriceX96), (uint256(1) << 192) / 1e30);
        if (rawPriceX30 == 0) revert InvalidPool();

        return _normalizeRawPrice(key, rawPriceX30);
    }

    function _normalizeRawPrice(PoolKey calldata key, uint256 rawPriceX30) internal view returns (uint256) {
        HookStorage storage $ = _hookStorage();
        address token0 = Currency.unwrap(key.currency0);
        address token1 = Currency.unwrap(key.currency1);

        // LUKAS has 18 decimals; the configured USDC reference has 6. The raw
        // ratio scaled by 1e30 therefore equals human USDC/LUKAS scaled by 1e18.
        if (token0 == $.lukasToken && token1 == $.usdcToken) return rawPriceX30;
        if (token0 == $.usdcToken && token1 == $.lukasToken) {
            uint256 inverse = FullMath.mulDiv(1e60, 1, rawPriceX30);
            if (inverse == 0) revert InvalidPool();
            return inverse;
        }
        revert InvalidPool();
    }

    /// @notice Return a time-weighted price based on tick changes recorded by this hook.
    /// @dev Reverts until an observation at or before the requested start time exists.
    function getTwapPrice(PoolKey calldata key, uint32 window)
        external
        view
        returns (uint256 twapPrice, int24 meanTick)
    {
        if (window < MIN_TWAP_WINDOW || window > MAX_TWAP_WINDOW) {
            revert InvalidTwapWindow();
        }
        _validatePair(key);

        PoolObservations storage observations = _hookStorage().poolObservations[key.toId()];
        if (observations.historyCount == 0 && observations.count == 0) revert InsufficientTwapHistory();

        uint32 now32 = uint32(block.timestamp);
        uint32 target;
        uint32 elapsedToNow;
        unchecked {
            target = now32 - window;
            elapsedToNow = now32 - observations.lastTimestamp;
        }
        int56 cumulativeNow = observations.tickCumulative + int56(observations.lastTick) * int56(uint56(elapsedToNow));

        (bool found, int56 cumulativeAtTarget) = _cumulativeAt(observations, target);
        if (!found) revert InsufficientTwapHistory();

        int56 cumulativeDelta = cumulativeNow - cumulativeAtTarget;
        int56 windowSigned = int56(uint56(window));
        int56 meanTickSigned = cumulativeDelta / windowSigned;
        if (cumulativeDelta < 0 && cumulativeDelta % windowSigned != 0) --meanTickSigned;
        meanTick = int24(meanTickSigned);

        uint160 sqrtPriceX96 = TickMath.getSqrtPriceAtTick(meanTick);
        uint256 rawPriceX30 = FullMath.mulDiv(uint256(sqrtPriceX96), uint256(sqrtPriceX96), (uint256(1) << 192) / 1e30);
        if (rawPriceX30 == 0) revert InvalidPool();
        twapPrice = _normalizeRawPrice(key, rawPriceX30);
    }

    /// @notice Copy observations from the legacy ring after upgrading an existing proxy.
    /// @dev Call once per active pool before resuming normal swaps; the first swap also migrates lazily.
    function migrateObservationHistory(PoolKey calldata key) external onlyOwner returns (uint16 copied) {
        _validatePair(key);
        PoolObservations storage observations = _hookStorage().poolObservations[key.toId()];
        uint16 previousCount = observations.historyCount;
        _migrateLegacyObservations(observations);
        copied = observations.historyCount - previousCount;
    }

    function _cumulativeAt(PoolObservations storage observations, uint32 target)
        private
        view
        returns (bool found, int56 cumulativeAtTarget)
    {
        if (observations.historyCount == 0) return _legacyCumulativeAt(observations, target);

        uint16 oldest = uint16(
            (uint256(observations.historyNextIndex) + OBSERVATION_HISTORY_CAPACITY - observations.historyCount)
                % OBSERVATION_HISTORY_CAPACITY
        );
        uint256 low;
        uint256 high = observations.historyCount;
        while (low < high) {
            uint256 middle = low + (high - low) / 2;
            uint16 candidateIndex = uint16((uint256(oldest) + middle) % OBSERVATION_HISTORY_CAPACITY);
            int32 relativeTime;
            unchecked {
                relativeTime = int32(observations.history[candidateIndex].timestamp - target);
            }
            if (relativeTime <= 0) low = middle + 1;
            else high = middle;
        }
        if (low == 0) return (false, 0);

        uint16 index = uint16((uint256(oldest) + low - 1) % OBSERVATION_HISTORY_CAPACITY);
        Observation storage observation = observations.history[index];
        uint32 elapsed;
        unchecked {
            elapsed = target - observation.timestamp;
        }
        cumulativeAtTarget = observation.tickCumulative + int56(observation.tick) * int56(uint56(elapsed));
        return (true, cumulativeAtTarget);
    }

    function _legacyCumulativeAt(PoolObservations storage observations, uint32 target)
        private
        view
        returns (bool found, int56 cumulativeAtTarget)
    {
        uint8 oldest = uint8(
            (uint256(observations.nextIndex) + LEGACY_OBSERVATION_CAPACITY - observations.count)
                % LEGACY_OBSERVATION_CAPACITY
        );

        for (uint256 i; i < observations.count; ++i) {
            uint8 index = uint8((uint256(oldest) + i) % LEGACY_OBSERVATION_CAPACITY);
            Observation storage observation = observations.observations[index];
            int32 relativeTime;
            unchecked {
                relativeTime = int32(observation.timestamp - target);
            }
            if (relativeTime <= 0) {
                uint32 elapsed;
                unchecked {
                    elapsed = target - observation.timestamp;
                }
                cumulativeAtTarget = observation.tickCumulative + int56(observation.tick) * int56(uint56(elapsed));
                found = true;
            }
        }
    }

    function _initializeObservations(PoolId poolId, int24 tick) private {
        PoolObservations storage observations = _hookStorage().poolObservations[poolId];
        uint32 timestamp = uint32(block.timestamp);
        observations.lastTimestamp = timestamp;
        observations.lastTick = tick;
        _writeObservation(poolId, observations, timestamp, tick);
    }

    function _recordCurrentObservation(PoolKey calldata key) private {
        PoolId poolId = key.toId();
        PoolObservations storage observations = _hookStorage().poolObservations[poolId];
        if (observations.historyCount == 0) _migrateLegacyObservations(observations);
        if (observations.historyCount == 0) revert InsufficientTwapHistory();

        (, int24 currentTick,,) = poolManager.getSlot0(poolId);
        uint32 timestamp = uint32(block.timestamp);
        uint32 elapsed;
        unchecked {
            elapsed = timestamp - observations.lastTimestamp;
        }
        observations.tickCumulative += int56(observations.lastTick) * int56(uint56(elapsed));
        observations.lastTimestamp = timestamp;
        observations.lastTick = currentTick;
        _writeObservation(poolId, observations, timestamp, currentTick);
    }

    function _writeObservation(PoolId poolId, PoolObservations storage observations, uint32 timestamp, int24 tick)
        private
    {
        uint16 latestIndex = observations.historyNextIndex == 0
            ? OBSERVATION_HISTORY_CAPACITY - 1
            : observations.historyNextIndex - 1;
        if (observations.historyCount != 0 && observations.history[latestIndex].timestamp == timestamp) {
            observations.history[latestIndex] = Observation(timestamp, observations.tickCumulative, tick);
        } else {
            observations.history[observations.historyNextIndex] =
                Observation(timestamp, observations.tickCumulative, tick);
            observations.historyNextIndex =
                uint16((uint256(observations.historyNextIndex) + 1) % OBSERVATION_HISTORY_CAPACITY);
            if (observations.historyCount < OBSERVATION_HISTORY_CAPACITY) ++observations.historyCount;
        }
        emit TickObservationRecorded(poolId, timestamp, tick);
    }

    function _migrateLegacyObservations(PoolObservations storage observations) private {
        if (observations.historyCount != 0 || observations.count == 0) return;

        uint8 oldest = uint8(
            (uint256(observations.nextIndex) + LEGACY_OBSERVATION_CAPACITY - observations.count)
                % LEGACY_OBSERVATION_CAPACITY
        );
        for (uint256 i; i < observations.count; ++i) {
            uint8 legacyIndex = uint8((uint256(oldest) + i) % LEGACY_OBSERVATION_CAPACITY);
            observations.history[observations.historyNextIndex] = observations.observations[legacyIndex];
            observations.historyNextIndex =
                uint16((uint256(observations.historyNextIndex) + 1) % OBSERVATION_HISTORY_CAPACITY);
            ++observations.historyCount;
        }
    }

    function _calculateDeviation(uint256 poolPrice, uint256 fairPrice)
        internal
        pure
        returns (int256 deviationBps, bool isOverPeg)
    {
        if (fairPrice == 0) revert InvalidFairPrice();

        if (poolPrice >= fairPrice) {
            uint256 positiveBps = FullMath.mulDiv(poolPrice - fairPrice, 10_000, fairPrice);
            if (positiveBps > uint256(type(int256).max)) revert DeviationOverflow();
            return (int256(positiveBps), true);
        }

        uint256 negativeBps = FullMath.mulDiv(fairPrice - poolPrice, 10_000, fairPrice);
        if (negativeBps > uint256(type(int256).max)) revert DeviationOverflow();
        return (-int256(negativeBps), false);
    }

    function _validatePair(PoolKey calldata key) internal view {
        address token0 = Currency.unwrap(key.currency0);
        address token1 = Currency.unwrap(key.currency1);
        HookStorage storage $ = _hookStorage();
        if (!((token0 == $.lukasToken && token1 == $.usdcToken) || (token0 == $.usdcToken && token1 == $.lukasToken))) {
            revert InvalidPool();
        }
    }

    function _authorizeUpgrade(address newImplementation) internal view override onlyOwner {
        LukasHook nextImplementation = LukasHook(newImplementation);
        if (nextImplementation.poolManager() != poolManager) {
            revert IncompatibleUpgrade(newImplementation);
        }
        Hooks.validateHookPermissions(IHooks(address(this)), nextImplementation.getHookPermissions());
    }

    function contractVersion() external pure virtual returns (uint64) {
        return 1;
    }

    function basketIndex() external view returns (ILatAmBasketIndex) {
        return _hookStorage().basketIndex;
    }

    function stabilizerVault() external view returns (StabilizerVault) {
        return _hookStorage().stabilizerVault;
    }

    function lukasToken() external view returns (address) {
        return _hookStorage().lukasToken;
    }

    function usdcToken() external view returns (address) {
        return _hookStorage().usdcToken;
    }

    function owner() public view returns (address) {
        return _hookStorage().owner;
    }

    function minDeviationBps() external view returns (uint16) {
        return _hookStorage().minDeviationBps;
    }

    /// @notice Automatic in-callback minting and burning are intentionally disabled.
    function autoStabilize() external pure returns (bool) {
        return false;
    }

    function setAutoStabilize(bool enabled) external view onlyOwner {
        if (enabled) revert AutomaticExecutionDisabled();
    }

    function setMinDeviationBps(uint16 newBps) external onlyOwner {
        if (newBps == 0) revert InvalidConfiguration();
        HookStorage storage $ = _hookStorage();
        uint16 previous = $.minDeviationBps;
        $.minDeviationBps = newBps;
        emit MinimumDeviationUpdated(previous, newBps);
    }

    /** @notice Switch to a finalized, fresh basket index deployment. */
    function setBasketIndex(address newBasketIndex) external onlyOwner {
        if (newBasketIndex == address(0)) revert InvalidConfiguration();
        ILatAmBasketIndex next = ILatAmBasketIndex(newBasketIndex);
        if (next.hasStaleFeeds() || next.getLukasFairPriceInUSDC() == 0) revert InvalidFairPrice();
        HookStorage storage $ = _hookStorage();
        address previous = address($.basketIndex);
        $.basketIndex = next;
        emit BasketIndexUpdated(previous, newBasketIndex);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert InvalidOwner();
        HookStorage storage $ = _hookStorage();
        address previous = $.owner;
        $.owner = newOwner;
        emit OwnershipTransferred(previous, newOwner);
    }

    function getPegStatus(PoolKey calldata key)
        external
        view
        returns (uint256 poolPrice, uint256 fairPrice, int256 deviationBps, bool isOverPeg)
    {
        poolPrice = _getPoolPrice(key);
        fairPrice = _hookStorage().basketIndex.getLukasFairPriceInUSDC();
        (deviationBps, isOverPeg) = _calculateDeviation(poolPrice, fairPrice);
    }

    modifier onlyOwner() {
        if (msg.sender != owner()) revert Unauthorized();
        _;
    }

    function _hookStorage() private pure returns (HookStorage storage $) {
        bytes32 slot = LUKAS_HOOK_STORAGE;
        assembly ("memory-safe") {
            $.slot := slot
        }
    }

    function _beforeAddLiquidity(address, PoolKey calldata, IPoolManager.ModifyLiquidityParams calldata, bytes calldata)
        internal
        pure
        override
        returns (bytes4)
    {
        return BaseHook.beforeAddLiquidity.selector;
    }

    function _beforeRemoveLiquidity(
        address,
        PoolKey calldata,
        IPoolManager.ModifyLiquidityParams calldata,
        bytes calldata
    ) internal pure override returns (bytes4) {
        return BaseHook.beforeRemoveLiquidity.selector;
    }

    function _afterAddLiquidity(
        address,
        PoolKey calldata,
        IPoolManager.ModifyLiquidityParams calldata,
        BalanceDelta,
        BalanceDelta,
        bytes calldata
    ) internal pure override returns (bytes4, BalanceDelta) {
        return (BaseHook.afterAddLiquidity.selector, BalanceDeltaLibrary.ZERO_DELTA);
    }

    function _afterRemoveLiquidity(
        address,
        PoolKey calldata,
        IPoolManager.ModifyLiquidityParams calldata,
        BalanceDelta,
        BalanceDelta,
        bytes calldata
    ) internal pure override returns (bytes4, BalanceDelta) {
        return (BaseHook.afterRemoveLiquidity.selector, BalanceDeltaLibrary.ZERO_DELTA);
    }

    function _beforeSwap(address, PoolKey calldata, IPoolManager.SwapParams calldata, bytes calldata)
        internal
        pure
        override
        returns (bytes4, BeforeSwapDelta, uint24)
    {
        return (BaseHook.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
    }

    function _afterInitialize(address, PoolKey calldata, uint160, int24) internal pure override returns (bytes4) {
        return BaseHook.afterInitialize.selector;
    }

    function _beforeDonate(address, PoolKey calldata, uint256, uint256, bytes calldata)
        internal
        pure
        override
        returns (bytes4)
    {
        return BaseHook.beforeDonate.selector;
    }

    function _afterDonate(address, PoolKey calldata, uint256, uint256, bytes calldata)
        internal
        pure
        override
        returns (bytes4)
    {
        return BaseHook.afterDonate.selector;
    }
}

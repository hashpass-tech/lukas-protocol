// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ERC20} from "solmate/src/tokens/ERC20.sol";
import {Owned} from "solmate/src/auth/Owned.sol";
import {ReentrancyGuard} from "solmate/src/utils/ReentrancyGuard.sol";
import {SafeTransferLib} from "solmate/src/utils/SafeTransferLib.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {IPriceFeed} from "../interfaces/IPriceFeed.sol";

/// @notice Owner-seeded constant-product AMM for synthetic peso / quote-token testing.
/// @dev This is an explicitly synthetic pool. It does not represent an FX venue or oracle.
contract SyntheticPesoAMM is ERC20, Owned, ReentrancyGuard, IPriceFeed {
    using SafeTransferLib for ERC20;

    uint256 public constant FEE_NUMERATOR = 9_970;
    uint256 public constant FEE_DENOMINATOR = 10_000;
    uint256 public constant MINIMUM_LIQUIDITY = 1_000;
    uint256 public constant OBSERVATION_CAPACITY = 64;

    struct Observation {
        uint64 timestamp;
        uint256 cumulativePriceX8;
    }

    ERC20 public immutable baseToken;
    ERC20 public immutable quoteToken;
    uint8 public immutable baseDecimals;
    uint8 public immutable quoteDecimals;
    uint256 public immutable quoteUsdPriceX8;
    uint32 public immutable twapWindow;
    uint32 public staleAfter;
    string public override currency;

    uint112 public reserveBase;
    uint112 public reserveQuote;
    uint64 public lastTimestamp;
    uint256 public priceCumulativeLastX8;

    Observation[64] private observations;
    uint8 private observationCount;
    uint8 private nextObservationIndex;

    error InvalidConfiguration();
    error InvalidAddress();
    error InvalidAmount();
    error InvalidRecipient();
    error Expired();
    error InsufficientOutput();
    error InsufficientLiquidity();
    error ReserveLimitExceeded();
    error StalePriceFeed();
    error InsufficientTwapHistory();

    event Sync(uint112 reserveBase, uint112 reserveQuote);
    event Mint(address indexed sender, address indexed recipient, uint256 amountBase, uint256 amountQuote, uint256 liquidity);
    event Burn(address indexed sender, address indexed recipient, uint256 amountBase, uint256 amountQuote, uint256 liquidity);
    event Swap(
        address indexed sender,
        address indexed recipient,
        address indexed tokenIn,
        uint256 amountIn,
        uint256 amountOut
    );
    event StaleAfterUpdated(uint32 oldValue, uint32 newValue);

    constructor(
        address pesoToken,
        address usdQuoteToken,
        string memory currencyCode,
        uint256 quoteTokenUsdPriceX8,
        uint32 twapWindowSeconds,
        uint32 staleAfterSeconds,
        address poolOwner
    ) ERC20("Synthetic Peso AMM LP", "sPESO-LP", 18) Owned(poolOwner) {
        if (
            pesoToken == address(0) || usdQuoteToken == address(0) || pesoToken == usdQuoteToken
                || poolOwner == address(0) || bytes(currencyCode).length != 3
        ) revert InvalidAddress();
        if (
            pesoToken.code.length == 0 || usdQuoteToken.code.length == 0 || quoteTokenUsdPriceX8 == 0
                || quoteTokenUsdPriceX8 > 1e12 || twapWindowSeconds == 0
                || staleAfterSeconds < twapWindowSeconds
        ) revert InvalidConfiguration();

        ERC20 base = ERC20(pesoToken);
        ERC20 quote = ERC20(usdQuoteToken);
        if (base.decimals() > 18 || quote.decimals() < 6 || quote.decimals() > 18) {
            revert InvalidConfiguration();
        }

        baseToken = base;
        quoteToken = quote;
        baseDecimals = base.decimals();
        quoteDecimals = quote.decimals();
        quoteUsdPriceX8 = quoteTokenUsdPriceX8;
        twapWindow = twapWindowSeconds;
        staleAfter = staleAfterSeconds;
        currency = currencyCode;
    }

    /// @notice Add liquidity at the current reserve ratio and receive LP shares.
    function addLiquidity(
        uint256 amountBaseDesired,
        uint256 amountQuoteDesired,
        uint256 amountBaseMin,
        uint256 amountQuoteMin,
        address recipient,
        uint256 deadline
    ) external nonReentrant returns (uint256 amountBase, uint256 amountQuote, uint256 liquidity) {
        if (block.timestamp > deadline) revert Expired();
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        if (amountBaseDesired == 0 || amountQuoteDesired == 0) revert InvalidAmount();
        if (amountBaseDesired > type(uint112).max || amountQuoteDesired > type(uint112).max) {
            revert ReserveLimitExceeded();
        }

        if (reserveBase == 0 && reserveQuote == 0) {
            amountBase = amountBaseDesired;
            amountQuote = amountQuoteDesired;
        } else {
            if (reserveBase == 0 || reserveQuote == 0) revert InsufficientLiquidity();
            uint256 quoteOptimal = FullMath.mulDiv(amountBaseDesired, reserveQuote, reserveBase);
            if (quoteOptimal <= amountQuoteDesired) {
                amountBase = amountBaseDesired;
                amountQuote = quoteOptimal;
            } else {
                uint256 baseOptimal = FullMath.mulDiv(amountQuoteDesired, reserveBase, reserveQuote);
                amountBase = baseOptimal;
                amountQuote = amountQuoteDesired;
            }
        }
        if (amountBase < amountBaseMin || amountQuote < amountQuoteMin || amountBase == 0 || amountQuote == 0) {
            revert InsufficientOutput();
        }

        uint256 supplyBefore = totalSupply;
        baseToken.safeTransferFrom(msg.sender, address(this), amountBase);
        quoteToken.safeTransferFrom(msg.sender, address(this), amountQuote);

        if (supplyBefore == 0) {
            uint256 root = _sqrt(amountBase * amountQuote);
            if (root <= MINIMUM_LIQUIDITY) revert InsufficientLiquidity();
            liquidity = root - MINIMUM_LIQUIDITY;
            _mint(address(0x000000000000000000000000000000000000dEaD), MINIMUM_LIQUIDITY);
        } else {
            liquidity = _min(
                FullMath.mulDiv(amountBase, supplyBefore, reserveBase),
                FullMath.mulDiv(amountQuote, supplyBefore, reserveQuote)
            );
            if (liquidity == 0) revert InsufficientLiquidity();
        }

        _mint(recipient, liquidity);
        _update(baseToken.balanceOf(address(this)), quoteToken.balanceOf(address(this)));
        emit Mint(msg.sender, recipient, amountBase, amountQuote, liquidity);
    }

    /// @notice Burn LP shares and withdraw the matching fraction of both reserves.
    function removeLiquidity(
        uint256 liquidity,
        uint256 amountBaseMin,
        uint256 amountQuoteMin,
        address recipient,
        uint256 deadline
    ) external nonReentrant returns (uint256 amountBase, uint256 amountQuote) {
        if (block.timestamp > deadline) revert Expired();
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        if (liquidity == 0 || totalSupply == 0) revert InvalidAmount();

        uint256 supplyBefore = totalSupply;
        amountBase = FullMath.mulDiv(liquidity, reserveBase, supplyBefore);
        amountQuote = FullMath.mulDiv(liquidity, reserveQuote, supplyBefore);
        if (amountBase < amountBaseMin || amountQuote < amountQuoteMin || amountBase == 0 || amountQuote == 0) {
            revert InsufficientOutput();
        }

        _burn(msg.sender, liquidity);
        baseToken.safeTransfer(recipient, amountBase);
        quoteToken.safeTransfer(recipient, amountQuote);
        _update(baseToken.balanceOf(address(this)), quoteToken.balanceOf(address(this)));
        emit Burn(msg.sender, recipient, amountBase, amountQuote, liquidity);
    }

    /// @notice Swap exact input with a minimum output and deadline.
    function swapExactInput(
        bool baseToQuote,
        uint256 amountIn,
        uint256 amountOutMin,
        address recipient,
        uint256 deadline
    ) external nonReentrant returns (uint256 amountOut) {
        if (block.timestamp > deadline) revert Expired();
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        if (amountIn == 0 || reserveBase == 0 || reserveQuote == 0) revert InsufficientLiquidity();

        ERC20 tokenIn = baseToQuote ? baseToken : quoteToken;
        ERC20 tokenOut = baseToQuote ? quoteToken : baseToken;
        uint256 reserveIn = baseToQuote ? reserveBase : reserveQuote;
        uint256 reserveOut = baseToQuote ? reserveQuote : reserveBase;

        tokenIn.safeTransferFrom(msg.sender, address(this), amountIn);
        uint256 balanceIn = tokenIn.balanceOf(address(this));
        if (balanceIn <= reserveIn) revert InvalidAmount();
        if (balanceIn > type(uint112).max) revert ReserveLimitExceeded();
        uint256 actualAmountIn = balanceIn - reserveIn;
        uint256 amountInWithFee = actualAmountIn * FEE_NUMERATOR;
        amountOut = FullMath.mulDiv(
            amountInWithFee,
            reserveOut,
            reserveIn * FEE_DENOMINATOR + amountInWithFee
        );
        if (amountOut < amountOutMin || amountOut == 0 || amountOut >= reserveOut) revert InsufficientOutput();

        tokenOut.safeTransfer(recipient, amountOut);
        _update(baseToken.balanceOf(address(this)), quoteToken.balanceOf(address(this)));
        emit Swap(msg.sender, recipient, address(tokenIn), actualAmountIn, amountOut);
    }

    /// @notice Update the maximum age of pool activity accepted by the feed.
    function setStaleAfter(uint32 newValue) external onlyOwner {
        if (newValue < twapWindow) revert InvalidConfiguration();
        emit StaleAfterUpdated(staleAfter, newValue);
        staleAfter = newValue;
    }

    /// @inheritdoc IPriceFeed
    function getPriceUSD() external view override returns (uint256 price, uint256 lastUpdated) {
        if (_isStale()) revert StalePriceFeed();
        uint256 nowTimestamp = block.timestamp;
        uint256 startTimestamp = nowTimestamp - twapWindow;
        uint256 cumulativeNow = _cumulativeAt(nowTimestamp);
        uint256 cumulativeStart = _cumulativeAt(startTimestamp);
        price = (cumulativeNow - cumulativeStart) / twapWindow;
        lastUpdated = lastTimestamp;
    }

    /// @inheritdoc IPriceFeed
    function isStale() external view override returns (bool) {
        return _isStale();
    }

    function getObservationCount() external view returns (uint256) {
        return observationCount;
    }

    function _isStale() internal view returns (bool) {
        if (lastTimestamp == 0 || reserveBase == 0 || reserveQuote == 0) return true;
        if (block.timestamp < twapWindow || block.timestamp - lastTimestamp > staleAfter) return true;
        uint256 target = block.timestamp - twapWindow;
        if (observationCount == 0) return true;
        Observation memory oldest = _observationAt(0);
        return target < oldest.timestamp;
    }

    function _cumulativeAt(uint256 timestamp) internal view returns (uint256) {
        if (timestamp >= lastTimestamp) {
            return priceCumulativeLastX8 + _spotPriceX8() * (timestamp - lastTimestamp);
        }

        Observation memory previous;
        bool hasPrevious;
        for (uint256 i = 0; i < observationCount; i++) {
            Observation memory current = _observationAt(i);
            if (current.timestamp == timestamp) return current.cumulativePriceX8;
            if (current.timestamp > timestamp) {
                if (!hasPrevious) revert InsufficientTwapHistory();
                uint256 span = uint256(current.timestamp) - previous.timestamp;
                uint256 elapsed = timestamp - previous.timestamp;
                return previous.cumulativePriceX8
                    + FullMath.mulDiv(current.cumulativePriceX8 - previous.cumulativePriceX8, elapsed, span);
            }
            previous = current;
            hasPrevious = true;
        }
        revert InsufficientTwapHistory();
    }

    function _observationAt(uint256 chronologicalIndex) internal view returns (Observation memory) {
        uint256 oldestIndex = (uint256(nextObservationIndex) + OBSERVATION_CAPACITY - observationCount)
            % OBSERVATION_CAPACITY;
        return observations[(oldestIndex + chronologicalIndex) % OBSERVATION_CAPACITY];
    }

    function _update(uint256 balanceBase, uint256 balanceQuote) internal {
        if (balanceBase > type(uint112).max || balanceQuote > type(uint112).max) revert ReserveLimitExceeded();

        if (lastTimestamp == 0) {
            lastTimestamp = uint64(block.timestamp);
            _writeObservation(lastTimestamp, priceCumulativeLastX8);
        } else {
            uint64 timestamp = uint64(block.timestamp);
            uint256 elapsed = uint256(timestamp) - lastTimestamp;
            if (reserveBase != 0 && reserveQuote != 0 && elapsed != 0) {
                priceCumulativeLastX8 += _spotPriceX8() * elapsed;
            }
            lastTimestamp = timestamp;
            _writeObservation(timestamp, priceCumulativeLastX8);
        }

        reserveBase = uint112(balanceBase);
        reserveQuote = uint112(balanceQuote);
        emit Sync(reserveBase, reserveQuote);
    }

    function _writeObservation(uint64 timestamp, uint256 cumulativePriceX8) internal {
        if (observationCount != 0) {
            uint256 newestIndex = (uint256(nextObservationIndex) + OBSERVATION_CAPACITY - 1) % OBSERVATION_CAPACITY;
            if (observations[newestIndex].timestamp == timestamp) {
                observations[newestIndex] = Observation(timestamp, cumulativePriceX8);
                return;
            }
        }

        observations[nextObservationIndex] = Observation(timestamp, cumulativePriceX8);
        nextObservationIndex = uint8((uint256(nextObservationIndex) + 1) % OBSERVATION_CAPACITY);
        if (observationCount < OBSERVATION_CAPACITY) observationCount++;
    }

    function _spotPriceX8() internal view returns (uint256) {
        if (reserveBase == 0 || reserveQuote == 0) revert InsufficientLiquidity();
        uint256 numeratorScale = quoteUsdPriceX8 * (10 ** uint256(baseDecimals));
        uint256 denominatorScale = uint256(reserveBase) * (10 ** uint256(quoteDecimals));
        return FullMath.mulDiv(reserveQuote, numeratorScale, denominatorScale);
    }

    function _sqrt(uint256 value) internal pure returns (uint256 result) {
        if (value == 0) return 0;
        result = value;
        uint256 candidate = value / 2 + 1;
        while (candidate < result) {
            result = candidate;
            candidate = (value / candidate + candidate) / 2;
        }
    }

    function _min(uint256 a, uint256 b) internal pure returns (uint256) {
        return a < b ? a : b;
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {FullMath} from "v4-core/src/libraries/FullMath.sol";

/// @notice Small-range liquidity math used by the testnet LUKAS pool seeder.
library LukasLiquidityAmounts {
    error InvalidPriceRange();
    error ZeroLiquidity();
    error LiquidityOverflow();

    uint256 private constant Q96 = 1 << 96;

    function getLiquidityForAmounts(
        uint160 sqrtPriceX96,
        uint160 sqrtPriceLowerX96,
        uint160 sqrtPriceUpperX96,
        uint256 amount0,
        uint256 amount1
    ) internal pure returns (uint128 liquidity) {
        if (
            sqrtPriceLowerX96 == 0 || sqrtPriceLowerX96 >= sqrtPriceX96
                || sqrtPriceX96 >= sqrtPriceUpperX96 || amount0 == 0 || amount1 == 0
        ) revert InvalidPriceRange();

        uint256 liquidity0 = FullMath.mulDiv(amount0, sqrtPriceX96, Q96);
        liquidity0 = FullMath.mulDiv(liquidity0, sqrtPriceUpperX96, sqrtPriceUpperX96 - sqrtPriceX96);
        uint256 liquidity1 = FullMath.mulDiv(amount1, Q96, sqrtPriceX96 - sqrtPriceLowerX96);
        uint256 result = liquidity0 < liquidity1 ? liquidity0 : liquidity1;
        if (result == 0) revert ZeroLiquidity();
        if (result > type(uint128).max) revert LiquidityOverflow();
        liquidity = uint128(result);
    }
}

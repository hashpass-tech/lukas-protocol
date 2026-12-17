// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IStabilizerVault
 * @notice Interface for the LUKAS reference-response vault prototype
 * @dev Legacy stabilization method names are retained for ABI compatibility; they do not promise price parity or redemption.
 */
interface IStabilizerVault {
    /// @notice Legacy event name; emitted when LUKAS is minted for a response above the LPI reference
    event StabilizationMint(uint256 amount, uint256 poolPrice, uint256 fairPrice);
    
    /// @notice Legacy event name; emitted when LUKAS is bought back for a response below the LPI reference
    event StabilizationBuyback(uint256 amount, uint256 poolPrice, uint256 fairPrice);
    
    /// @notice Emitted when liquidity is added to the pool
    event LiquidityAdded(uint256 lukasAmount, uint256 usdcAmount);
    
    /// @notice Emitted when liquidity is removed from the pool
    event LiquidityRemoved(uint256 lukasAmount, uint256 usdcAmount);

    /**
     * @notice Mint LUKAS for an operator-authorized response when pool price is above the LPI reference
     * @param amount Amount of LUKAS to mint
     * @param recipient Address to receive minted LUKAS
     */
    function stabilizeMint(uint256 amount, address recipient) external;

    /**
     * @notice Buy back and burn LUKAS for an operator-authorized response when pool price is below the LPI reference
     * @param amount Amount of LUKAS to buyback
     */
    function stabilizeBuyback(uint256 amount) external;

    /** @notice Release bounded USDC treasury collateral to an authorized executor. */
    function releaseCollateral(address token, address recipient, uint256 amount) external;

    /**
     * @notice Add liquidity to the LUKAS/USDC pool
     * @param lukasAmount Amount of LUKAS to add
     * @param usdcAmount Amount of USDC to add
     */
    function addLiquidity(uint256 lukasAmount, uint256 usdcAmount) external;

    /**
     * @notice Remove liquidity from the LUKAS/USDC pool
     * @param liquidity Amount of liquidity to remove
     */
    function removeLiquidity(uint256 liquidity) external;

    /**
     * @notice Get the current collateral balance
     * @return usdc USDC balance
     * @return lukas LUKAS balance
     */
    function getCollateralBalance() external view returns (uint256 usdc, uint256 lukas);

    /**
     * @notice Check if the vault is authorized to perform stabilization
     * @param caller Address to check
     * @return True if authorized
     */
    function isAuthorized(address caller) external view returns (bool);
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IStabilizerVault} from "./interfaces/IStabilizerVault.sol";
import {ILatAmBasketIndex} from "./interfaces/ILatAmBasketIndex.sol";
import {LukasToken} from "./LukasToken.sol";
import {Owned} from "solmate/src/auth/Owned.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title StabilizerVault
 * @notice Prototype module for LUKAS price-deviation responses against the LPI reference
 * @dev Proposed mint and buyback actions do not guarantee market-price parity or redemption.
 * 
 * Responsibilities:
 * - Mint LUKAS for a proposed response when pool price is above the LPI reference
 * - Buy back and burn LUKAS for a proposed response when pool price is below the LPI reference
 * - Manage a configured USDC balance for proposed buyback actions
 * - Add/remove liquidity from LUKAS/USDC pool
 * 
 * Governance and production operating controls are not established by this contract.
 */
contract StabilizerVault is IStabilizerVault, Owned {
    using SafeERC20 for IERC20;

    /// @notice The LUKAS token contract
    LukasToken public immutable lukas;
    
    /// @notice The LatAm Basket Index oracle
    ILatAmBasketIndex public basketIndex;
    
    /// @notice USDC token address
    address public immutable usdc;
    
    /// @notice Addresses authorized to trigger stabilization (LukasHook, keepers)
    mapping(address => bool) public authorized;
    
    /// @notice Maximum mint per stabilization action (prevents manipulation)
    uint256 public maxMintPerAction;
    
    /// @notice Maximum buyback per stabilization action
    uint256 public maxBuybackPerAction;

    /// @notice USDC limit for one authorized buyback executor call.
    uint256 public maxCollateralPerAction;
    
    /// @notice Minimum deviation threshold to trigger stabilization (in bps, e.g., 100 = 1%)
    uint256 public deviationThreshold;
    
    /// @notice Cooldown between stabilization actions (prevents spam)
    uint256 public cooldownPeriod;
    
    /// @notice Last stabilization timestamp
    uint256 public lastStabilization;
    
    /// @notice Total LUKAS minted for stabilization
    uint256 public totalMinted;
    
    /// @notice Total LUKAS bought back
    uint256 public totalBoughtBack;

    event AuthorizationUpdated(address indexed account, bool authorized);
    event ParametersUpdated(uint256 maxMint, uint256 maxBuyback, uint256 threshold, uint256 cooldown);
    event MaxCollateralPerActionUpdated(uint256 previousAmount, uint256 newAmount);
    event BasketIndexUpdated(address indexed previousIndex, address indexed newIndex);
    event CollateralReleased(address indexed token, address indexed recipient, uint256 amount);
    event CollateralDeposited(address indexed token, uint256 amount);
    event CollateralWithdrawn(address indexed token, uint256 amount, address indexed to);

    error Unauthorized();
    error CooldownNotElapsed();
    error DeviationBelowThreshold();
    error ExceedsMaxMint();
    error ExceedsMaxBuyback();
    error InsufficientCollateral();
    error ZeroAmount();
    error InvalidBasketIndex();
    error ExceedsMaxCollateral();

    modifier onlyAuthorized() {
        if (!authorized[msg.sender] && msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier cooldownElapsed() {
        if (block.timestamp < lastStabilization + cooldownPeriod) revert CooldownNotElapsed();
        _;
    }

    constructor(
        address _lukas,
        address _basketIndex,
        address _usdc
    ) Owned(msg.sender) {
        lukas = LukasToken(_lukas);
        basketIndex = ILatAmBasketIndex(_basketIndex);
        usdc = _usdc;
        
        // Default parameters
        maxMintPerAction = 10_000e18;      // 10,000 LUKAS max per mint
        maxBuybackPerAction = 10_000e18;   // 10,000 LUKAS max per buyback
        maxCollateralPerAction = 10_000e6; // 10,000 USDC max released per action
        deviationThreshold = 100;           // 1% deviation threshold
        cooldownPeriod = 5 minutes;         // 5 minute cooldown
    }

    /**
     * @notice Update authorization for an address
     * @param account Address to update
     * @param _authorized Whether to authorize or revoke
     */
    function setAuthorized(address account, bool _authorized) external onlyOwner {
        authorized[account] = _authorized;
        emit AuthorizationUpdated(account, _authorized);
    }

    /**
     * @notice Update stabilization parameters
     */
    function setParameters(
        uint256 _maxMint,
        uint256 _maxBuyback,
        uint256 _threshold,
        uint256 _cooldown
    ) external onlyOwner {
        maxMintPerAction = _maxMint;
        maxBuybackPerAction = _maxBuyback;
        deviationThreshold = _threshold;
        cooldownPeriod = _cooldown;
        emit ParametersUpdated(_maxMint, _maxBuyback, _threshold, _cooldown);
    }

    function setMaxCollateralPerAction(uint256 newAmount) external onlyOwner {
        uint256 previousAmount = maxCollateralPerAction;
        maxCollateralPerAction = newAmount;
        emit MaxCollateralPerActionUpdated(previousAmount, newAmount);
    }

    /** @notice Point a new vault deployment at a finalized, fresh basket version. */
    function setBasketIndex(address newBasketIndex) external onlyOwner {
        if (newBasketIndex == address(0)) revert InvalidBasketIndex();
        ILatAmBasketIndex next = ILatAmBasketIndex(newBasketIndex);
        if (next.hasStaleFeeds() || next.getLukasFairPriceInUSDC() == 0) revert InvalidBasketIndex();
        address previous = address(basketIndex);
        basketIndex = next;
        emit BasketIndexUpdated(previous, newBasketIndex);
    }

    /**
     * @inheritdoc IStabilizerVault
     * @dev Legacy function name; mints LUKAS for an operator-authorized response above the LPI reference.
     */
    function stabilizeMint(uint256 amount, address recipient) 
        external 
        override 
        onlyAuthorized 
        cooldownElapsed 
    {
        if (amount == 0) revert ZeroAmount();
        if (amount > maxMintPerAction) revert ExceedsMaxMint();
        
        // Mint LUKAS to recipient (usually the pool or this vault)
        lukas.mint(recipient, amount);
        
        totalMinted += amount;
        lastStabilization = block.timestamp;
        
        uint256 fairPrice = basketIndex.getLukasFairPriceInUSDC();
        emit StabilizationMint(amount, 0, fairPrice); // poolPrice would come from hook
    }

    /**
     * @inheritdoc IStabilizerVault
     * @dev Legacy function name; buys back and burns LUKAS for an operator-authorized response below the LPI reference.
     */
    function stabilizeBuyback(uint256 amount) 
        external 
        override 
        onlyAuthorized 
        cooldownElapsed 
    {
        if (amount == 0) revert ZeroAmount();
        if (amount > maxBuybackPerAction) revert ExceedsMaxBuyback();
        
        // Check we have LUKAS to burn (from previous buyback swaps)
        if (lukas.balanceOf(address(this)) < amount) revert InsufficientCollateral();
        
        // Burn the LUKAS
        lukas.burn(address(this), amount);
        
        totalBoughtBack += amount;
        lastStabilization = block.timestamp;
        
        uint256 fairPrice = basketIndex.getLukasFairPriceInUSDC();
        emit StabilizationBuyback(amount, 0, fairPrice);
    }

    /**
     * @notice Release bounded USDC to an authorized keeper for a market buyback.
     * @dev The caller must settle the purchased LUKAS back to this vault and call
     *      `stabilizeBuyback` in the same transaction; a revert rolls back both.
     */
    function releaseCollateral(address token, address recipient, uint256 amount)
        external
        override
        onlyAuthorized
    {
        if (token != usdc || recipient == address(0) || amount == 0) revert ZeroAmount();
        if (amount > maxCollateralPerAction) revert ExceedsMaxCollateral();
        if (IERC20(token).balanceOf(address(this)) < amount) revert InsufficientCollateral();
        IERC20(token).safeTransfer(recipient, amount);
        emit CollateralReleased(token, recipient, amount);
    }

    /**
     * @inheritdoc IStabilizerVault
     */
    function addLiquidity(uint256 lukasAmount, uint256 usdcAmount) 
        external 
        override 
        onlyAuthorized 
    {
        // TODO: Implement actual liquidity addition via Uniswap v4 PositionManager
        // This would involve:
        // 1. Approve tokens to PositionManager
        // 2. Call mint() or increaseLiquidity()
        
        emit LiquidityAdded(lukasAmount, usdcAmount);
    }

    /**
     * @inheritdoc IStabilizerVault
     */
    function removeLiquidity(uint256 liquidity) 
        external 
        override 
        onlyAuthorized 
    {
        // TODO: Implement actual liquidity removal via Uniswap v4 PositionManager
        
        emit LiquidityRemoved(0, 0); // Actual amounts would come from the removal
    }

    /**
     * @inheritdoc IStabilizerVault
     */
    function getCollateralBalance() 
        external 
        view 
        override 
        returns (uint256 usdcBalance, uint256 lukasBalance) 
    {
        // Read USDC balance
        (bool success, bytes memory data) = usdc.staticcall(
            abi.encodeWithSignature("balanceOf(address)", address(this))
        );
        if (success && data.length >= 32) {
            usdcBalance = abi.decode(data, (uint256));
        }
        
        lukasBalance = lukas.balanceOf(address(this));
    }

    /**
     * @inheritdoc IStabilizerVault
     */
    function isAuthorized(address caller) external view override returns (bool) {
        return authorized[caller] || caller == owner;
    }

    /**
     * @notice Deposit collateral (USDC or LUKAS)
     * @dev Tokens must be approved before calling
     */
    function depositCollateral(address token, uint256 amount) external {
        (bool success,) = token.call(
            abi.encodeWithSignature("transferFrom(address,address,uint256)", msg.sender, address(this), amount)
        );
        require(success, "Transfer failed");
        emit CollateralDeposited(token, amount);
    }

    /**
     * @notice Withdraw collateral (owner only)
     */
    function withdrawCollateral(address token, uint256 amount, address to) external onlyOwner {
        (bool success,) = token.call(
            abi.encodeWithSignature("transfer(address,uint256)", to, amount)
        );
        require(success, "Transfer failed");
        emit CollateralWithdrawn(token, amount, to);
    }

    /**
     * @notice Calculate pool-price deviation from the configured LPI reference
     * @param poolPrice Current pool price (1e18)
     * @return deviation Deviation in basis points (positive = above reference, negative = below reference)
     * @return isOverPeg Legacy field name; true when pool price is above the configured reference
     */
    function calculateDeviation(uint256 poolPrice) 
        external 
        view 
        returns (int256 deviation, bool isOverPeg) 
    {
        uint256 fairPrice = basketIndex.getLukasFairPriceInUSDC();
        
        if (poolPrice > fairPrice) {
            deviation = int256(((poolPrice - fairPrice) * 10000) / fairPrice);
            isOverPeg = true;
        } else {
            deviation = -int256(((fairPrice - poolPrice) * 10000) / fairPrice);
            isOverPeg = false;
        }
    }

    /**
     * @notice Check if stabilization should be triggered
     * @param poolPrice Current pool price (1e18)
     * @return _shouldStabilize True if deviation exceeds threshold
     * @return isOverPeg True if over-peg (should mint)
     * @return deviationBps Absolute deviation in basis points
     */
    function shouldStabilize(uint256 poolPrice) 
        external 
        view 
        returns (bool _shouldStabilize, bool isOverPeg, uint256 deviationBps) 
    {
        uint256 fairPrice = basketIndex.getLukasFairPriceInUSDC();
        
        if (poolPrice > fairPrice) {
            deviationBps = ((poolPrice - fairPrice) * 10000) / fairPrice;
            isOverPeg = true;
        } else {
            deviationBps = ((fairPrice - poolPrice) * 10000) / fairPrice;
            isOverPeg = false;
        }
        
        _shouldStabilize = deviationBps >= deviationThreshold && 
                          block.timestamp >= lastStabilization + cooldownPeriod;
        
        return (_shouldStabilize, isOverPeg, deviationBps);
    }

    /// @notice Receive ETH for collateral
    receive() external payable {}
}

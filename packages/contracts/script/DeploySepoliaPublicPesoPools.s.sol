// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {ERC20} from "solmate/src/tokens/ERC20.sol";
import {FullMath} from "v4-core/src/libraries/FullMath.sol";
import {SyntheticPesoAMM} from "../src/testing/SyntheticPesoAMM.sol";
import {LatAmBasketIndex} from "../src/oracles/LatAmBasketIndex.sol";

/// @notice Deploys controlled AMMs using public Sera Sepolia peso test tokens.
/// @dev Claim all five base tokens and Sera USDC to the deployer before running.
contract DeploySepoliaPublicPesoPools is Script {
    uint256 internal constant SEPOLIA_CHAIN_ID = 11_155_111;
    address internal constant SERA_USDC = 0x965d4B4546716e416E950Bc30467D128455D2d0E;
    address internal constant ARST = 0x8e461D96B83e54FE02CF76B792664e3B799E36dA;
    address internal constant BRZ = 0x3cE0FF0c1D7F38De7B7a2a63a1e0D750FF42478b;
    address internal constant COPM = 0x8711Ca3e7dBB1E67445cB7e7c4DdC474476a8be0;
    address internal constant CHLT = 0xb7f36AE290dD1e24aDd6eE916115179818A5c062;
    address internal constant MXNB = 0x19ef1B6a3B58D162f8fa1f13bF7cF6AC68208335;

    uint256 internal constant PRICE_SCALE = 1e8;
    uint256 internal constant BASE_SEED_TOKENS = 100;
    uint256 internal constant QUOTE_USD_PRICE_X8 = 100_000_000;
    uint32 internal constant TWAP_WINDOW = 30 minutes;
    uint32 internal constant STALE_AFTER = 7 days;

    error WrongNetwork(uint256 actualChainId);
    error InvalidToken(address token);
    error TokenSymbolMismatch(address token, string expected, string actual);
    error InsufficientTokenBalance(address token, uint256 required, uint256 available);

    function run() external {
        if (block.chainid != SEPOLIA_CHAIN_ID) revert WrongNetwork(block.chainid);
        address deployer = vm.envAddress("DEPLOYER_ADDRESS");
        ERC20 quote = ERC20(SERA_USDC);
        _validateToken(SERA_USDC, "USDC");
        if (quote.decimals() != 6) revert InvalidToken(SERA_USDC);

        uint256 quoteRequired = _preflightBase(ARST, "ARST", deployer, quote, 100_000);
        quoteRequired += _preflightBase(BRZ, "BRZ", deployer, quote, 20_000_000);
        quoteRequired += _preflightBase(COPM, "COPM", deployer, quote, 25_000);
        quoteRequired += _preflightBase(CHLT, "CHLT", deployer, quote, 110_000);
        quoteRequired += _preflightBase(MXNB, "MXNB", deployer, quote, 5_800_000);
        uint256 quoteBalance = quote.balanceOf(deployer);
        if (quoteBalance < quoteRequired) {
            revert InsufficientTokenBalance(SERA_USDC, quoteRequired, quoteBalance);
        }

        vm.startBroadcast();
        LatAmBasketIndex basket = new LatAmBasketIndex();
        console.log("LatAmBasketIndex:", address(basket));

        _createAndSeed(basket, quote, deployer, "ARS", ARST, "ARST", 100_000);
        _createAndSeed(basket, quote, deployer, "BRL", BRZ, "BRZ", 20_000_000);
        _createAndSeed(basket, quote, deployer, "COP", COPM, "COPM", 25_000);
        _createAndSeed(basket, quote, deployer, "CLP", CHLT, "CHLT", 110_000);
        _createAndSeed(basket, quote, deployer, "MXN", MXNB, "MXNB", 5_800_000);

        vm.stopBroadcast();
        console.log("Public-token peso pools wired; wait 30 minutes before basket finalization.");
        console.log("Pool TWAPs are controlled test prices, not external FX observations.");
    }

    function _preflightBase(
        address tokenAddress,
        string memory expectedSymbol,
        address deployer,
        ERC20 quote,
        uint256 priceX8
    ) internal view returns (uint256 quoteRequired) {
        _validateToken(tokenAddress, expectedSymbol);
        ERC20 base = ERC20(tokenAddress);
        if (base.decimals() > 18) revert InvalidToken(tokenAddress);

        uint256 baseAmount = _baseSeedAmount(base);
        uint256 baseBalance = base.balanceOf(deployer);
        if (baseBalance < baseAmount) {
            revert InsufficientTokenBalance(tokenAddress, baseAmount, baseBalance);
        }
        quoteRequired = _quoteSeedAmount(base, quote, priceX8);
    }

    function _validateToken(address tokenAddress, string memory expectedSymbol) internal view {
        if (tokenAddress == address(0) || tokenAddress.code.length == 0) revert InvalidToken(tokenAddress);
        string memory actualSymbol = ERC20(tokenAddress).symbol();
        if (keccak256(bytes(actualSymbol)) != keccak256(bytes(expectedSymbol))) {
            revert TokenSymbolMismatch(tokenAddress, expectedSymbol, actualSymbol);
        }
    }

    function _createAndSeed(
        LatAmBasketIndex basket,
        ERC20 quote,
        address deployer,
        string memory currencyCode,
        address tokenAddress,
        string memory expectedSymbol,
        uint256 priceX8
    ) internal {
        ERC20 base = ERC20(tokenAddress);
        uint256 baseAmount = _baseSeedAmount(base);
        uint256 quoteAmount = _quoteSeedAmount(base, quote, priceX8);

        SyntheticPesoAMM pool = new SyntheticPesoAMM(
            tokenAddress,
            address(quote),
            currencyCode,
            QUOTE_USD_PRICE_X8,
            TWAP_WINDOW,
            STALE_AFTER,
            deployer
        );
        require(base.approve(address(pool), baseAmount), "Peso-token approval failed");
        require(quote.approve(address(pool), quoteAmount), "Sera USDC approval failed");
        pool.addLiquidity(baseAmount, quoteAmount, baseAmount, quoteAmount, deployer, block.timestamp + 1 hours);
        basket.setFeed(currencyCode, address(pool));

        console.log(string.concat(currencyCode, " token (", expectedSymbol, ") :"), tokenAddress);
        console.log(string.concat(currencyCode, " pool:"), address(pool));
    }

    function _baseSeedAmount(ERC20 base) internal view returns (uint256) {
        return BASE_SEED_TOKENS * (10 ** uint256(base.decimals()));
    }

    function _quoteSeedAmount(ERC20 base, ERC20 quote, uint256 priceX8) internal view returns (uint256) {
        uint256 baseScale = 10 ** uint256(base.decimals());
        uint256 quoteScale = 10 ** uint256(quote.decimals());
        return FullMath.mulDiv(
            _baseSeedAmount(base),
            priceX8 * quoteScale,
            PRICE_SCALE * baseScale
        );
    }
}

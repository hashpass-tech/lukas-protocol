// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {ERC20} from "solmate/src/tokens/ERC20.sol";
import {SyntheticPesoToken} from "../src/testing/SyntheticPesoToken.sol";
import {SyntheticPesoAMM} from "../src/testing/SyntheticPesoAMM.sol";
import {LatAmBasketIndex} from "../src/oracles/LatAmBasketIndex.sol";

/// @notice Deploys five synthetic peso/USDC pools and wires their TWAPs to the LPI.
/// @dev Synthetic test fixture only. Run FinalizeSepoliaSyntheticBasket.s.sol after TWAP warm-up.
contract DeploySepoliaSyntheticBasket is Script {
    uint256 internal constant SEPOLIA_CHAIN_ID = 11_155_111;
    address internal constant SEPOLIA_USDC = 0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238;
    uint256 internal constant QUOTE_USD_PRICE_X8 = 100_000_000;
    uint256 internal constant BASE_SEED = 100e18;
    uint32 internal constant TWAP_WINDOW = 30 minutes;
    uint32 internal constant STALE_AFTER = 7 days;

    function run() external {
        require(block.chainid == SEPOLIA_CHAIN_ID, "Sepolia only");
        address deployer = vm.envAddress("DEPLOYER_ADDRESS");
        ERC20 usdc = ERC20(SEPOLIA_USDC);
        require(SEPOLIA_USDC.code.length != 0 && usdc.decimals() == 6, "Unexpected Sepolia USDC");

        vm.startBroadcast();

        LatAmBasketIndex basket = new LatAmBasketIndex();
        console.log("LatAmBasketIndex:", address(basket));

        _createAndSeed(basket, usdc, deployer, "BRL", "Synthetic Brazilian Real", "mBRL", 20_000_000);
        _createAndSeed(basket, usdc, deployer, "MXN", "Synthetic Mexican Peso", "mMXN", 5_800_000);
        _createAndSeed(basket, usdc, deployer, "COP", "Synthetic Colombian Peso", "mCOP", 25_000);
        _createAndSeed(basket, usdc, deployer, "CLP", "Synthetic Chilean Peso", "mCLP", 110_000);
        _createAndSeed(basket, usdc, deployer, "ARS", "Synthetic Argentine Peso", "mARS", 100_000);

        vm.stopBroadcast();
        console.log("Five synthetic feeds wired. Wait for the 30-minute TWAP, then run the finalize script.");
        console.log("These test prices are controlled inputs and are not FX data.");
    }

    function _createAndSeed(
        LatAmBasketIndex basket,
        ERC20 usdc,
        address deployer,
        string memory currencyCode,
        string memory tokenName,
        string memory tokenSymbol,
        uint256 quoteSeed
    ) internal {
        SyntheticPesoToken token = new SyntheticPesoToken(tokenName, tokenSymbol, deployer);
        SyntheticPesoAMM pool = new SyntheticPesoAMM(
            address(token), SEPOLIA_USDC, currencyCode, QUOTE_USD_PRICE_X8, TWAP_WINDOW, STALE_AFTER, deployer
        );
        address tokenAddress = address(token);
        address poolAddress = address(pool);

        token.mint(deployer, BASE_SEED);
        require(token.approve(poolAddress, BASE_SEED), "Peso approval failed");
        require(usdc.approve(poolAddress, quoteSeed), "USDC approval failed");
        pool.addLiquidity(BASE_SEED, quoteSeed, BASE_SEED, quoteSeed, deployer, block.timestamp + 1 hours);
        basket.setFeed(currencyCode, poolAddress);

        console.log(string.concat(currencyCode, " token:"), tokenAddress);
        console.log(string.concat(currencyCode, " pool:"), poolAddress);
    }
}

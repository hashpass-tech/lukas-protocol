// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import {StabilizerVault} from "../src/StabilizerVault.sol";
import {LukasToken} from "../src/LukasToken.sol";

/**
 * @title DeployStabilizerVault
 * @notice Deploys the StabilizerVault prototype for LPI-reference deviation tests
 * @dev Requires LukasToken, LatAmBasketIndex, and USDC addresses
 */
contract DeployStabilizerVault is Script {
    
    // Stabilizer parameters
    uint256 constant MAX_MINT_PER_ACTION = 10000 ether; // 10k LUKAS max per mint
    uint256 constant MAX_BUYBACK_PER_ACTION = 10000 ether; // 10k LUKAS max per buyback
    uint256 constant DEVIATION_THRESHOLD = 200; // 2% deviation triggers stabilization
    uint256 constant COOLDOWN_PERIOD = 1 hours; // 1 hour between stabilizations

    function run() external {
        require(block.chainid == 11_155_111 || block.chainid == 80_002, "Sepolia or Amoy only");
        address lukasToken = vm.envAddress("LUKAS_TOKEN");
        address basketIndex = vm.envAddress("LUKAS_BASKET_INDEX");
        address usdcToken = vm.envAddress("LUKAS_USDC");
        address deployer = vm.envAddress("DEPLOYER_ADDRESS");
        
        vm.startBroadcast();

        // Deploy StabilizerVault
        StabilizerVault vault = new StabilizerVault(lukasToken, basketIndex, usdcToken);
        
        // Set parameters
        vault.setParameters(
            MAX_MINT_PER_ACTION,
            MAX_BUYBACK_PER_ACTION,
            DEVIATION_THRESHOLD,
            COOLDOWN_PERIOD
        );
        LukasToken(lukasToken).setMinter(address(vault));
        
        console.log("========================================");
        console.log("StabilizerVault Deployment");
        console.log("========================================");
        console.log("StabilizerVault deployed at:", address(vault));
        console.log("LukasToken:", lukasToken);
        console.log("BasketIndex:", basketIndex);
        console.log("USDC:", usdcToken);
        console.log("Owner:", deployer);
        console.log("");
        console.log("Parameters:");
        console.log("- Max Mint:", MAX_MINT_PER_ACTION / 1e18, "LUKAS");
        console.log("- Max Buyback:", MAX_BUYBACK_PER_ACTION / 1e18, "LUKAS");
        console.log("- Deviation Threshold:", DEVIATION_THRESHOLD / 100, "%");
        console.log("- Cooldown:", COOLDOWN_PERIOD / 3600, "hours");
        console.log("========================================");
        console.log("");
        console.log("NEXT STEPS:");
        console.log("1. Save StabilizerVault address:", address(vault));
        console.log("2. Verify the vault and minter configuration on the selected testnet.");
        console.log("3. Deploy the UUPS hook proxy and rebalance executor.");
        console.log("========================================");

        vm.stopBroadcast();
    }
}

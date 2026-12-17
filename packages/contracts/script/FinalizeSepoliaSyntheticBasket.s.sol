// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {Script, console} from "forge-std/Script.sol";
import {LatAmBasketIndex} from "../src/oracles/LatAmBasketIndex.sol";

/// @notice Finalizes a previously deployed synthetic LPI after all pool TWAPs mature.
contract FinalizeSepoliaSyntheticBasket is Script {
    uint256 internal constant SEPOLIA_CHAIN_ID = 11_155_111;

    function run() external {
        require(block.chainid == SEPOLIA_CHAIN_ID, "Sepolia only");
        address basketAddress = vm.envAddress("SEPOLIA_PESO_BASKET_INDEX");

        vm.startBroadcast();
        LatAmBasketIndex basket = LatAmBasketIndex(basketAddress);
        basket.finalize();
        (uint256 indexX8, uint256 lastUpdated) = basket.getIndexUSD();
        vm.stopBroadcast();

        console.log("Synthetic basket finalized:", basketAddress);
        console.log("LPI test price (USD x 1e8):", indexX8);
        console.log("Oldest feed update:", lastUpdated);
    }
}

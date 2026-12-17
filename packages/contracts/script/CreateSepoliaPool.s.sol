// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";

/// @notice The former script created a hookless pool with placeholder token
///         addresses and a stale PoolManager address. Use DeployLukasHook and
///         DeployLukasSwapStack after verifying the current Sepolia config.
contract CreateSepoliaPool is Script {
    error DeprecatedScript();

    function run() external pure {
        revert DeprecatedScript();
    }
}

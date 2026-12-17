// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {LukasHook} from "../src/LukasHook.sol";
import {LukasHookProxyFactory} from "../src/deployment/LukasHookProxyFactory.sol";
import {IPoolManager} from "v4-core/src/interfaces/IPoolManager.sol";

/// @notice Deploys a locked implementation and an atomically initialized,
///         CREATE2-mined ERC-1967 proxy with the required v4 permission bits.
contract DeployLukasHook is Script {
    uint160 private constant PERMISSION_MASK = (1 << 14) - 1;
    uint160 private constant REQUIRED_PERMISSIONS = (1 << 13) | (1 << 6);
    uint256 private constant MAX_SALT_ATTEMPTS = 500_000;

    function run() external {
        address poolManager = vm.envAddress("LUKAS_POOL_MANAGER");
        address basketIndex = vm.envAddress("LUKAS_BASKET_INDEX");
        address stabilizerVault = vm.envAddress("LUKAS_STABILIZER_VAULT");
        address lukasToken = vm.envAddress("LUKAS_TOKEN");
        address usdcToken = vm.envAddress("LUKAS_USDC");
        address hookOwner = vm.envAddress("LUKAS_HOOK_OWNER");

        vm.startBroadcast();
        LukasHook implementation = new LukasHook(IPoolManager(poolManager));
        LukasHookProxyFactory factory = new LukasHookProxyFactory();

        bytes memory initializationCall =
            abi.encodeCall(LukasHook.initialize, (basketIndex, stabilizerVault, lukasToken, usdcToken, hookOwner));
        bytes32 salt = _findSalt(factory, address(implementation), initializationCall);
        address proxy = factory.deploy(address(implementation), initializationCall, salt);
        vm.stopBroadcast();

        console.log("LukasHook implementation:", address(implementation));
        console.log("LukasHook proxy:", proxy);
        console.log("Proxy factory:", address(factory));
        console.logBytes32(salt);
        console.log("Hook permissions:", uint256(uint160(proxy) & PERMISSION_MASK));
        console.log("Hook owner:", hookOwner);
    }

    function _findSalt(LukasHookProxyFactory factory, address implementation, bytes memory initializationCall)
        private
        view
        returns (bytes32)
    {
        bytes32 initCodeHash = factory.proxyInitCodeHash(implementation, initializationCall);
        for (uint256 nonce; nonce < MAX_SALT_ATTEMPTS; ++nonce) {
            bytes32 salt = keccak256(abi.encode(block.chainid, address(factory), nonce));
            address candidate = address(
                uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(factory), salt, initCodeHash))))
            );
            if ((uint160(candidate) & PERMISSION_MASK) == REQUIRED_PERMISSIONS) return salt;
        }
        revert("LukasHook CREATE2 salt search exhausted");
    }
}

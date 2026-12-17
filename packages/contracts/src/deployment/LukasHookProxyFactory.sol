// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import {IERC1822Proxiable} from "@openzeppelin/contracts/interfaces/draft-IERC1822.sol";
import {IHooks} from "v4-core/src/interfaces/IHooks.sol";
import {Hooks} from "v4-core/src/libraries/Hooks.sol";

interface ILukasHookPermissionSource {
    function getHookPermissions() external pure returns (Hooks.Permissions memory);
}

/// @title LukasHookProxyFactory
/// @notice CREATE2 deploys and validates the permission-bearing UUPS hook proxy.
/// @dev The factory is intentionally permissionless. Initialization calldata is
///      part of the CREATE2 address and is executed atomically by ERC1967Proxy.
contract LukasHookProxyFactory {
    uint160 public constant PERMISSION_MASK = (1 << 14) - 1;
    uint160 public constant EXPECTED_HOOK_PERMISSIONS = (1 << 13) | (1 << 6);
    bytes32 private constant ERC1967_IMPLEMENTATION_SLOT =
        0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc;

    error InvalidImplementation(address implementation);
    error InvalidHookAddress(address hook, uint160 actualPermissions);

    event HookProxyDeployed(address indexed proxy, address indexed implementation, bytes32 salt);

    function deploy(address implementation, bytes calldata initializationCall, bytes32 salt)
        external
        returns (address proxy)
    {
        if (implementation.code.length == 0) revert InvalidImplementation(implementation);
        try IERC1822Proxiable(implementation).proxiableUUID() returns (bytes32 slot) {
            if (slot != ERC1967_IMPLEMENTATION_SLOT) revert InvalidImplementation(implementation);
        } catch {
            revert InvalidImplementation(implementation);
        }

        proxy = address(new ERC1967Proxy{salt: salt}(implementation, initializationCall));
        uint160 actualPermissions = uint160(proxy) & PERMISSION_MASK;
        if (actualPermissions != EXPECTED_HOOK_PERMISSIONS) {
            revert InvalidHookAddress(proxy, actualPermissions);
        }

        Hooks.validateHookPermissions(IHooks(proxy), ILukasHookPermissionSource(implementation).getHookPermissions());
        emit HookProxyDeployed(proxy, implementation, salt);
    }

    function predictDeterministicAddress(address implementation, bytes calldata initializationCall, bytes32 salt)
        external
        view
        returns (address predicted)
    {
        bytes32 initCodeHash = _proxyInitCodeHash(implementation, initializationCall);
        predicted =
            address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(this), salt, initCodeHash)))));
    }

    function proxyInitCodeHash(address implementation, bytes calldata initializationCall)
        external
        pure
        returns (bytes32)
    {
        return _proxyInitCodeHash(implementation, initializationCall);
    }

    function _proxyInitCodeHash(address implementation, bytes calldata initializationCall)
        private
        pure
        returns (bytes32)
    {
        return keccak256(
            abi.encodePacked(type(ERC1967Proxy).creationCode, abi.encode(implementation, initializationCall))
        );
    }
}

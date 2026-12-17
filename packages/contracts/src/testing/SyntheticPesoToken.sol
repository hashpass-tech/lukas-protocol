// SPDX-License-Identifier: MIT
pragma solidity ^0.8.26;

import {ERC20} from "solmate/src/tokens/ERC20.sol";
import {Owned} from "solmate/src/auth/Owned.sol";

/// @notice Test-only peso-shaped token. It is synthetic and has no FX backing.
contract SyntheticPesoToken is ERC20, Owned {
    constructor(string memory tokenName, string memory tokenSymbol, address tokenOwner)
        ERC20(tokenName, tokenSymbol, 18)
        Owned(tokenOwner)
    {}

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}

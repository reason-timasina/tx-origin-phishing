// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SafeWallet
 * @notice The fix: authorize with `msg.sender`.
 *
 * `msg.sender` is whoever called this function directly. When an attacker
 * contract calls back in, `msg.sender` is the attacker contract, not the
 * owner, so the check fails, even though `tx.origin` is still the owner.
 */
contract SafeWallet {
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    receive() external payable {}

    function transferTo(address payable dest, uint256 amount) external {
        require(msg.sender == owner, "not owner");
        (bool ok, ) = dest.call{value: amount}("");
        require(ok, "send failed");
    }
}

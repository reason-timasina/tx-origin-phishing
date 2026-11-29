// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title VulnerableWallet
 * @notice THIS CONTRACT CONTAINS A BUG - DO NOT USE.
 *
 * It authorizes withdrawals with `tx.origin`, the externally owned account
 * that started the whole transaction, instead of `msg.sender`, the account or
 * contract that called this function directly.
 *
 * It sends ETH with `.call`, which forwards (almost) all remaining gas. That is
 * the modern recommended way to send ETH, and it is what makes the attack work:
 * the receiving contract has enough gas to call straight back in.
 */
contract VulnerableWallet {
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    receive() external payable {}

    function transferTo(address payable dest, uint256 amount) external {
        // BUG: tx.origin is still the owner even when an attacker contract
        // is the one calling this function.
        require(tx.origin == owner, "not owner");
        (bool ok, ) = dest.call{value: amount}("");
        require(ok, "send failed");
    }
}

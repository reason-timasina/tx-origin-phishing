// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title TransferOnlyWallet
 * @notice Same `tx.origin` bug as VulnerableWallet, but it sends ETH with
 *         `.transfer`, like the classic example in the Solidity docs.
 *
 * `.transfer` forwards only a 2,300 gas stipend. That is not enough for the
 * attacker's receive function to call back into `transferTo`, so the attack
 * runs out of gas and the whole transaction reverts.
 *
 * This is NOT a fix. The authorization is still wrong. It only happens to be
 * unexploitable this way, and `.transfer` is discouraged in modern Solidity
 * because gas costs can change. Swap it for `.call` and the bug is live.
 */
contract TransferOnlyWallet {
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    receive() external payable {}

    function transferTo(address payable dest, uint256 amount) external {
        require(tx.origin == owner, "not owner");
        dest.transfer(amount);
    }
}

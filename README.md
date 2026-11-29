# tx.origin phishing: why `tx.origin` must never be used for authorization

A short write-up of a classic Solidity vulnerability, with contracts and tests
that show the attack working, a case where it quietly doesn't, and the fix.

## The bug in one sentence

`tx.origin` is the account that **started** the transaction, and it stays the
same through every contract the transaction passes through. So if a wallet
checks `require(tx.origin == owner)`, any contract the owner interacts with can
call back into the wallet and pass that check.

`msg.sender` is the account or contract that called the function **directly**.
That is what authorization should check.

## How the attack works

1. The owner has a wallet contract that authorizes `transferTo()` with
   `tx.origin`.
2. An attacker deploys a contract (`Attacker.sol`) and gets the owner to send
   it ETH: posing as a seller, a payee, an airdrop claim, anything.
3. The owner calls `wallet.transferTo(attackerContract, 1 ETH)`.
4. When the ETH arrives, the attacker contract's `receive()` immediately calls
   `wallet.transferTo(thief, everythingElse)`.
5. The wallet checks `tx.origin == owner`. The owner started the transaction,
   so the check passes, and the wallet empties itself into the thief's account.

The owner meant to send 1 ETH and lost all 10.

## What's in this repo

| Contract | Auth check | Sends ETH with | Result |
| --- | --- | --- | --- |
| `VulnerableWallet` | `tx.origin` | `.call` | **Drained** |
| `TransferOnlyWallet` | `tx.origin` | `.transfer` | Attack runs out of gas; bug is hidden, not fixed |
| `SafeWallet` | `msg.sender` | `.call` | Owner pays 1 ETH; nothing else moves |

`Attacker.sol` is the malicious contract. It only targets the wallets in this
repo on a local test network.

## The subtle part: why the docs example "doesn't work"

The well-known example in the Solidity docs sends ETH with `.transfer()`.
`.transfer()` only forwards 2,300 gas, which is not enough for the attacker's
contract to call back into the wallet. So that exact code can't be drained,
and the test `TransferOnlyWallet` shows the attack reverting.

That is **not** a defence:

- The authorization is still wrong. Change one line to `.call` (which is what
  modern Solidity recommends for sending ETH, because `.transfer`'s fixed gas
  can break when gas costs change) and the wallet is drainable.
- Relying on a gas limit for security is fragile. The real fix is to check the
  right thing.

## The fix

```solidity
require(msg.sender == owner, "not owner");
```

When the attacker contract calls back in, `msg.sender` is the attacker
contract, not the owner, so the call is rejected. The owner's original 1 ETH
payment still goes through.

## Running it

```bash
npm install
npm test
```

```
  tx.origin phishing
    VulnerableWallet (tx.origin + .call)
      ✔ lets the owner pay a normal account
      ✔ is drained when the owner pays the attacker contract
      ✔ still blocks a direct call from a non-owner
    TransferOnlyWallet (tx.origin + .transfer, the docs example)
      ✔ can't be drained, because .transfer's 2,300 gas stipend is too little to call back in
      ✔ pays normal accounts fine
    SafeWallet (msg.sender + .call), the fix
      ✔ pays the attacker contract only what the owner sent, and nothing more
      ✔ rejects a non-owner

  7 passing
```

## Is `tx.origin` ever OK?

Rarely. The one common use is `require(tx.origin == msg.sender)` to check that
the caller is an ordinary account rather than a contract, and even that is
weak: it blocks legitimate smart-contract wallets, and account abstraction
blurs the line between accounts and contracts. Don't use it for permissions.

## References

- Solidity docs, Security Considerations, "tx.origin":
  https://docs.soliditylang.org/en/latest/security-considerations.html#tx-origin
  (the original `TxUserWallet` / `TxAttackWallet` example this repo builds on)

## License

MIT

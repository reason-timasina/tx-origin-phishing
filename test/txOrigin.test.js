const { expect } = require("chai");
const { ethers } = require("hardhat");

const FUNDED = ethers.parseEther("10");
const PAYMENT = ethers.parseEther("1");

// owner  = the wallet's owner (the victim)
// thief  = the person who deployed the Attacker contract
// friend = an ordinary account, to show normal payments still work
async function setup(walletName) {
  const [owner, thief, friend] = await ethers.getSigners();

  const wallet = await ethers.deployContract(walletName, [], owner);
  await owner.sendTransaction({ to: await wallet.getAddress(), value: FUNDED });

  const attackerContract = await ethers.deployContract("Attacker", [], thief);

  return { owner, thief, friend, wallet, attackerContract };
}

const bal = (addr) => ethers.provider.getBalance(addr);

describe("tx.origin phishing", function () {
  describe("VulnerableWallet (tx.origin + .call)", function () {
    it("lets the owner pay a normal account", async function () {
      const { owner, friend, wallet } = await setup("VulnerableWallet");
      const before = await bal(friend.address);
      await wallet.connect(owner).transferTo(friend.address, PAYMENT);
      expect(await bal(friend.address)).to.equal(before + PAYMENT);
    });

    it("is drained when the owner pays the attacker contract", async function () {
      const { owner, thief, wallet, attackerContract } = await setup("VulnerableWallet");
      const thiefBefore = await bal(thief.address);
      const walletAddr = await wallet.getAddress();
      const attackerAddr = await attackerContract.getAddress();

      // The owner only means to send 1 ETH.
      await wallet.connect(owner).transferTo(attackerAddr, PAYMENT);

      // ...but the wallet ends up empty: 1 ETH went to the attacker contract
      // and the other 9 went straight to the thief's own account.
      expect(await bal(walletAddr)).to.equal(0n);
      expect(await bal(attackerAddr)).to.equal(PAYMENT);
      expect(await bal(thief.address)).to.equal(thiefBefore + FUNDED - PAYMENT);
    });

    it("still blocks a direct call from a non-owner", async function () {
      const { thief, wallet } = await setup("VulnerableWallet");
      await expect(
        wallet.connect(thief).transferTo(thief.address, PAYMENT)
      ).to.be.revertedWith("not owner");
    });
  });

  describe("TransferOnlyWallet (tx.origin + .transfer, the docs example)", function () {
    it("can't be drained, because .transfer's 2,300 gas stipend is too little to call back in", async function () {
      const { owner, wallet, attackerContract } = await setup("TransferOnlyWallet");
      const walletAddr = await wallet.getAddress();

      await expect(
        wallet.connect(owner).transferTo(await attackerContract.getAddress(), PAYMENT)
      ).to.be.reverted;

      // Nothing moved. The bug is still there; the gas limit just hides it.
      expect(await bal(walletAddr)).to.equal(FUNDED);
    });

    it("pays normal accounts fine", async function () {
      const { owner, friend, wallet } = await setup("TransferOnlyWallet");
      const before = await bal(friend.address);
      await wallet.connect(owner).transferTo(friend.address, PAYMENT);
      expect(await bal(friend.address)).to.equal(before + PAYMENT);
    });
  });

  describe("SafeWallet (msg.sender + .call), the fix", function () {
    it("pays the attacker contract only what the owner sent, and nothing more", async function () {
      const { owner, thief, wallet, attackerContract } = await setup("SafeWallet");
      const thiefBefore = await bal(thief.address);
      const walletAddr = await wallet.getAddress();
      const attackerAddr = await attackerContract.getAddress();

      await wallet.connect(owner).transferTo(attackerAddr, PAYMENT);

      expect(await bal(walletAddr)).to.equal(FUNDED - PAYMENT);
      expect(await bal(attackerAddr)).to.equal(PAYMENT);
      expect(await bal(thief.address)).to.equal(thiefBefore);
    });

    it("rejects a non-owner", async function () {
      const { thief, wallet } = await setup("SafeWallet");
      await expect(
        wallet.connect(thief).transferTo(thief.address, PAYMENT)
      ).to.be.revertedWith("not owner");
    });
  });
});

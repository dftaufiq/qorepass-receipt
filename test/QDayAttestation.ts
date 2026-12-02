import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";

describe("QDayAttestation", async () => {
  // Runs on Hardhat's simulated network; no QoreChain endpoint is needed.
  const { viem } = await network.create();

  it("starts empty", async () => {
    const attestation = await viem.deployContract("QDayAttestation", []);
    assert.equal(await attestation.read.count(), 0n);
  });

  it("stores an attestation with author and message, and emits Attested", async () => {
    const attestation = await viem.deployContract("QDayAttestation", []);
    const [author] = await viem.getWalletClients();
    const message = "I built before Q-Day — QorePass Receipt";

    await viem.assertions.emitWithArgs(attestation.write.attest([message]), attestation, "Attested", [
      author.account.address,
      0n,
      message,
    ]);

    assert.equal(await attestation.read.count(), 1n);
    const [storedAuthor, storedMessage, timestamp] = (await attestation.read.attestations([0n])) as [
      string,
      string,
      bigint,
    ];
    assert.equal(storedAuthor.toLowerCase(), author.account.address.toLowerCase());
    assert.equal(storedMessage, message);
    assert.ok(timestamp > 0n);
  });

  it("appends attestations in order", async () => {
    const attestation = await viem.deployContract("QDayAttestation", []);
    await attestation.write.attest(["first"]);
    await attestation.write.attest(["second"]);
    assert.equal(await attestation.read.count(), 2n);
    const [, second] = (await attestation.read.attestations([1n])) as [string, string, bigint];
    assert.equal(second, "second");
  });
});

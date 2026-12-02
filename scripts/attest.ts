/**
 * attest.ts - write (or read) a Q-Day attestation on qorechain-diana.
 *
 *   npm run attest                  write the default attestation message
 *   npm run attest -- "my message"  write a custom message
 *   npm run attest -- --read        read count + latest attestation only
 *
 * The write goes through the EVM lane, so the account needs a registered
 * ML-DSA-87 key and a live EVM authorisation window first
 * (npm run window -- register / open). Contract address comes from
 * ATTESTATION_ADDRESS or the Ignition deployment.
 */
import { existsSync, readFileSync } from "node:fs";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";

// qorechain-diana EVM (same values as qorechainTestnet in @qorechain/evm).
// QORE_EVM_RPC_URL override: for sandboxed/CI environments whose egress
// proxy resets Node POSTs to the public endpoint (use a local retrying
// relay there); the default is the official RPC.
const qorechainTestnet = defineChain({
  id: 9800,
  name: "QoreChain Testnet",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [process.env.QORE_EVM_RPC_URL ?? "https://evm-testnet.qore.host"] } },
  blockExplorers: { default: { name: "QoreChain Explorer", url: "https://explore.qore.network" } },
});

// Short, actionable errors instead of a stack trace.
function explain(err: unknown): never {
  const m = err instanceof Error ? (err as Error & { shortMessage?: string }).shortMessage ?? err.message : String(err);
  const full = err instanceof Error ? err.message : String(err);
  const named = /Error: (\w+)\(/.exec(full)?.[1];
  console.error(`refused: ${m.split("\n")[0]}${named ? ` (${named})` : ""}`);
  if (/window|pqc|authori[sz]ation/i.test(m)) console.error("hint: open an EVM window first: npm run window -- open (then wait ~10 s)");
  process.exit(1);
}
process.on("unhandledRejection", explain);
process.on("uncaughtException", explain);

const abi = parseAbi([
  "function attest(string message) returns (uint256)",
  "function count() view returns (uint256)",
  "function attestations(uint256) view returns (address author, string message, uint256 timestamp)",
]);

const DEFAULT_MESSAGE = "I built before Q-Day — QorePass Receipt";

function contractAddress(): Address {
  if (process.env.ATTESTATION_ADDRESS) return process.env.ATTESTATION_ADDRESS as Address;
  const f = "ignition/deployments/chain-9800/deployed_addresses.json";
  if (existsSync(f)) {
    const d = JSON.parse(readFileSync(f, "utf8")) as Record<string, Address>;
    if (d["QDayAttestationModule#QDayAttestation"]) return d["QDayAttestationModule#QDayAttestation"];
  }
  throw new Error("Deploy first (npm run deploy:testnet) or set ATTESTATION_ADDRESS");
}

const pub = createPublicClient({ chain: qorechainTestnet, transport: http() });
const address = contractAddress();
console.log(`QDayAttestation ${address} on qorechain-diana EVM (9800)`);
console.log(`attestations so far: ${await pub.readContract({ address, abi, functionName: "count" })}`);

const args = process.argv.slice(2).filter((a) => a !== "--");
if (args[0] !== "--read") {
  const message = args[0] ?? DEFAULT_MESSAGE;
  const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);
  const wallet = createWalletClient({ account, chain: qorechainTestnet, transport: http() });
  const gas = await pub.estimateContractGas({ address, abi, functionName: "attest", args: [message], account });
  const hash = await wallet.writeContract({ address, abi, functionName: "attest", args: [message], gas: (gas * 13n) / 10n });
  console.log(`attest tx: ${hash}`);
  const rc = await pub.waitForTransactionReceipt({ hash });
  console.log(`status: ${rc.status} in block ${rc.blockNumber}`);
  console.log(`explorer: https://explore.qore.network/tx/${hash} (switch to Testnet)`);
}

const count = await pub.readContract({ address, abi, functionName: "count" });
if (count > 0n) {
  const [author, message, timestamp] = await pub.readContract({
    address,
    abi,
    functionName: "attestations",
    args: [count - 1n],
  });
  console.log(`latest: #${count - 1n} by ${author} at ${new Date(Number(timestamp) * 1000).toISOString()}`);
  console.log(`message: "${message}"`);
}

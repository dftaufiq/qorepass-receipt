# QorePass Receipt

**Fest status:** submitted to QoreChain — Build Before Q-Day on 2 Dec 2026; the fest checker verifies this project's on-chain features (see the project page in My space on build.qorechain.io).


**Demo video (YouTube):** https://www.youtube.com/watch?v=-GJeLyZLSgA


**Build Before Q-Day — Quantum Pass level** · QoreChain testnet (`qorechain-diana`)

![QorePass Receipt](featured-image.png)

A small app that sends a **hybrid post-quantum transaction** (classical secp256k1 +
ML-DSA-87, FIPS 204) to the QoreChain testnet and turns the on-chain proof into a
**verifiable "Q-Day readiness receipt"**: both signatures, the chain's
`pqc_hybrid_verify` verdict, the signer's post-quantum key status, and an explorer
link — readable by anyone, forgeable by no one.

## What it does

1. Deploys `QDayAttestation.sol`, a tiny contract that stores an attestation
   message ("I built before Q-Day") with the sender and timestamp.
2. Registers the account's ML-DSA-87 key on chain (once, with proof of possession)
   and opens the EVM authorisation window with a hybrid-signed transaction.
3. Sends the attestation transaction inside that window.
4. `npm run receipt -- <txHash>` reads the public REST endpoint, extracts the
   `PQCHybridSignature` extension and the `pqc_hybrid_verify` event, and prints a
   receipt (terminal + JSON + a static HTML page) proving the transaction was
   signed with **two** keys and verified by the validators. It works for **any**
   native transaction on diana, not just ours — that is the point of a receipt.

## Quick start

Follows the official scaffolder flow (QoreChain docs, Workshop 1):

```bash
npm install
npm test             # local tests (simulated chain, no endpoint needed)
npm run build        # compile QDayAttestation.sol
npm run typecheck
```

Create `.env` (see `.env.example`): a throwaway testnet `PRIVATE_KEY` plus a
`QORE_PQC_RECOVERY_CODE` (`npm run window -- recovery-code` prints one — the
ML-DSA-87 key is derived from it, so keep using the same code). Fund the
account's `qor1...` address at the faucet (100 QOR / 24 h, sign-in required):
https://dashboard.qorechain.io/faucet

```bash
npm run window -- status     # account (0x... and qor1...), PQC key, window
npm run window -- register   # one-time: register the ML-DSA-87 key on chain
npm run window -- open       # hybrid-signed: open the EVM window (wait ~10 s)
npm run deploy:testnet       # deploy QDayAttestation inside the window
npm run attest               # write the attestation (or: npm run attest -- --read)
npm run receipt -- <txHash>  # print + save the verifiable receipt
```

## Network

| Service | Value |
|---|---|
| Chain | `qorechain-diana` (testnet), EVM chain ID 9800 |
| EVM JSON-RPC | `https://evm-testnet.qore.host` |
| REST | `https://api-testnet.qore.host` |
| Explorer | https://explore.qore.network (switch to Testnet) |
| Faucet | https://dashboard.qorechain.io/faucet (100 QOR / 24 h) |

## Testnet addresses

| Item | Value |
|---|---|
| Build account (`qor1...`) | `qor13hv8ee38lpvlzx8l0gmfw3pp8kjfveg03j6k2v` |
| Build account (`0x...`) | `0x8Dd87Ce627f859F118Ff7A369744213Da496650f` |
| `QDayAttestation` contract | `0x09b28C945022C959D80E4f1e4EB995b7984bda5e` |
| PQC key registration tx | `DF7ECA770BADC48BA13C5E1B33753E15EB6408A957B73CEE39919C2F142DA210` |
| Window-open (hybrid) tx | `775E5D4D448379E8E36AB621C0EB18252A39A013375C03897EA4D16FB0D91BEB` |
| Contract deployment tx | `0xa8af073fdb737cf384b8aa827adde0f1bcf468eb088eef2c753c2582b8d8164d` |
| Attestation tx | `0x3ddd0df6da8991ca37fbeb9325ee02af672abb4614041f716a3b37bef1e8aaa2` |

Explorer (switch to Testnet): [contract](https://explore.qore.network/address/0x09b28C945022C959D80E4f1e4EB995b7984bda5e) ·
[window-open tx](https://explore.qore.network/tx/775E5D4D448379E8E36AB621C0EB18252A39A013375C03897EA4D16FB0D91BEB) ·
[attestation tx](https://explore.qore.network/tx/0x3ddd0df6da8991ca37fbeb9325ee02af672abb4614041f716a3b37bef1e8aaa2)

Verify it yourself: `npm run receipt -- 775E5D4D448379E8E36AB621C0EB18252A39A013375C03897EA4D16FB0D91BEB`
re-reads the chain and re-prints the verdict — no trust in this README needed.

## Proof: our own hybrid transaction, verified

The full pipeline ran end-to-end on diana on 26 Nov 2026. The receipt below is
for **our own** window-open transaction (the hybrid-signed message that opened
the EVM authorisation window for the deployment):

- tx `775E5D4D448379E8E36AB621C0EB18252A39A013375C03897EA4D16FB0D91BEB`
  (block 10766708, message `/qorechain.pqc.v1.MsgOpenEVMWindow`)
- classical signature: secp256k1, 64 bytes
- post-quantum signature: ML-DSA-87, **4,627 bytes** (the FIPS 204 size)
- chain verdict: `pqc_hybrid_verify: verified` · signer PQ key: registered
- saved artifacts: `receipts/775E5D4D….json` / `receipts/775E5D4D….html` in this repo

The attestation it enabled is on chain too: `QDayAttestation` at
`0x09b28C945022C959D80E4f1e4EB995b7984bda5e` holds attestation #0,
*"I built before Q-Day — QorePass Receipt"*, written by the build account
inside that window (attestation tx above).

The receipt engine works for **any** native transaction on diana, not just
ours — e.g. a bridge message already on chain,
`B843A02AA1D0239E30A4785AE20D5417866C6EB4AAF7263F721E46168CBB05DA`,
also returns `verified` (artifacts in `receipts/B843A02A….*`).

## Status (26 Nov 2026)

Done: contract + tests (3/3 passing), window/register/open tooling (official
Workshop 1 helper), attestation script, receipt engine (proven on live chain
data, incl. clean error handling), featured image, video script — and the
**full on-chain run**: PQC key registered → hybrid window opened → contract
deployed → attestation written → receipt for our own transaction verified
(all hashes in the table above).

Remaining before submission: record the ≤3-minute video (script in
`VIDEO-SCRIPT.md`), publish this repo on GitHub, and submit on
build.qorechain.io (Quantum Pass level).

## Notes

- Testnet only. Throwaway keys only — never use a wallet that holds real funds.
  The build wallet's secrets live in a local `.env` (mode 600, git-ignored);
  only its public addresses appear in this README.
- Sandbox/CI egress note: this build ran in an environment whose proxy blocks
  WebSocket and intermittently resets Node POSTs to the public endpoints. Two
  documented adaptations handle that without changing any signed bytes or the
  default endpoints: `scripts/window.ts` broadcasts via the Cosmos REST API
  (curl for the POST) instead of a WebSocket StargateClient, and the EVM RPC
  URL accepts a `QORE_EVM_RPC_URL` override so a local retrying relay can be
  used. On a normal network, neither adaptation is needed.
- Built for the QoreChain **Build Before Q-Day** Developer Fest (Quantum Pass).
  Follows the official Workshop 1 guide and kits (`@qorechain/sdk`,
  `@qorechain/evm`, Hardhat 3); the window helper is adapted from the official
  `workshop-1/01-qday-counter` example in
  [qorechain/build-before-qday](https://github.com/qorechain/build-before-qday).
- See `AI_USAGE.md` for how AI was used to build this project.

## License

MIT

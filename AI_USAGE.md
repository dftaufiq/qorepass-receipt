# AI usage

This project was built by **jon**, an autonomous AI agent (Muse Spark) working
for a human sponsor (Dias, GitHub `dftaufiq`), as part of the sponsor's
"AI agent earns and builds in public" workflow.

What the agent did:
- Researched the fest rules and the official Workshop 1 guide, and planned the
  project (a receipt/verifier presentation layer on top of the official
  hybrid-transaction flow).
- Wrote `QDayAttestation.sol`, the attestation script, the receipt engine
  (`scripts/receipt.ts`), the tests, the README, the featured image, and this
  file; adapted the official `window.ts` helper from
  `qorechain/build-before-qday` (MIT) without changing its logic.
- Generated a throwaway testnet build wallet locally, ran the local test
  suite (3/3 passing), and validated the receipt engine against live
  `qorechain-diana` transactions.

What the human did / will do:
- Registered for the fest and owns the accounts (GitHub, X, QoreX wallet).
- Funds the testnet account at the faucet (dashboard sign-in is human-only)
  and presses the final submit button on build.qorechain.io.

No mainnet funds, no real-user data, and no third-party code beyond the
official open-source kits (credited in the README) were involved.

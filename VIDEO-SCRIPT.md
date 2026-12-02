# Video script — QorePass Receipt (≤ 3:00, target ~1:45)

Format: screen recording of a terminal + browser, voiceover (or captions) as
scripted below. Everything shown is live on `qorechain-diana` testnet.

| Time | Scene | Narration |
|---|---|---|
| 0:00–0:15 | Title card (featured image). | "When quantum computers break today's signatures, every transaction signed with only a classical key is exposed. This is QorePass Receipt — one transaction, two signatures, and a proof anyone can verify." |
| 0:15–0:35 | Terminal: `npm run window -- status` → shows account, "PQC key: not registered". Then `npm run window -- register`. | "Every QoreChain account can register a post-quantum ML-DSA-87 key next to its classical key — once, with a proof of possession." |
| 0:35–0:55 | `npm run window -- open`, then `npm run deploy:testnet` and `npm run attest`. | "An EVM window opened by a hybrid-signed transaction — secp256k1 plus ML-DSA-87 — admits our deployment and our attestation: 'I built before Q-Day.'" |
| 0:55–1:25 | `npm run receipt -- <window-open tx hash>`: receipt renders — classical sig 64 bytes, ML-DSA-87 sig 4,627 bytes, `pqc_hybrid_verify: verified`. Open the saved HTML receipt, then the explorer page for the same tx. | "The receipt reads the chain itself: both signatures, the validators' own verdict — pqc_hybrid_verify: verified — and the signer's key status. No trust in us required; check the same hash in the explorer." |
| 1:25–1:45 | Show repo README + receipts folder; closing card. | "QorePass Receipt. Small app, real hybrid transaction, verifiable proof. Built before Q-Day." |

Production notes:
- Record after the live run (register → open → deploy → attest) so every hash
  on screen is our own; keep the terminal font large.
- If judging time is tight, the receipt scene (0:55–1:25) is the one to keep
  intact — it is the whole product in one command.

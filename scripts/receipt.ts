/**
 * receipt.ts - turn a QoreChain transaction into a verifiable
 * "Q-Day readiness receipt".
 *
 *   npm run receipt -- <txHash>            print + save JSON/HTML receipt
 *   npm run receipt -- <txHash> --no-save  print only
 *
 * Works for ANY native-lane transaction on qorechain-diana (the hybrid-signed
 * window-open transaction is the canonical one): the script reads the public
 * REST endpoint, extracts the classical secp256k1 signature, the
 * PQCHybridSignature extension (ML-DSA-87), the chain's own
 * `pqc_hybrid_verify` event, and the signer's on-chain PQC key status, then
 * renders a receipt anyone can re-check against the chain.
 *
 * Exit codes: 0 = hybrid proof verified · 2 = tx found, no hybrid proof ·
 *             1 = error (tx not found / network).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { fetchPqcStatus } from "@qorechain/sdk";

const NETWORKS = {
  testnet: { chainId: "qorechain-diana", rest: "https://api-testnet.qore.host", explorer: "https://explore.qore.network" },
  mainnet: { chainId: "qorechain-vladi", rest: "https://api.qore.host", explorer: "https://explore.qore.network" },
} as const;

type NetworkName = keyof typeof NETWORKS;
const netName = (process.env.QORE_NETWORK ?? "testnet") as NetworkName;
const net = NETWORKS[netName];
if (!net) {
  console.error(`QORE_NETWORK must be "testnet" or "mainnet", got "${netName}"`);
  process.exit(1);
}

const args = process.argv.slice(2).filter((a) => a !== "--");
const save = !args.includes("--no-save");
const hashArg = args.find((a) => !a.startsWith("-"));
if (!hashArg) {
  console.error("Usage: npm run receipt -- <txHash> [--no-save]");
  process.exit(1);
}
const hash = hashArg.replace(/^0x/i, "").toUpperCase();

const b64len = (s?: string): number => (s ? Buffer.from(s, "base64").length : 0);
const b64hex = (s?: string, n = 24): string => (s ? Buffer.from(s, "base64").subarray(0, n).toString("hex") : "");

function algoName(id: string | null | undefined): string {
  if (!id) return "n/a";
  if (id === "1" || id === "dilithium5" || id.toUpperCase() === "ALGORITHM_DILITHIUM5") return "ML-DSA-87 (FIPS 204)";
  return id;
}

interface Receipt {
  network: string;
  chainId: string;
  hash: string;
  height: string;
  timestamp: string;
  code: number;
  gasUsed: string;
  messages: string[];
  memo: string;
  signer: string;
  classical: { keyType: string; signatureBytes: number; signatureHexPrefix: string };
  postQuantum: {
    present: boolean;
    extensionType: string | null;
    algorithm: string | null;
    signatureBytes: number;
    signatureHexPrefix: string;
  };
  chainVerdict: Array<Record<string, string>>;
  signerPqcKeyRegistered: boolean | null;
  verified: boolean;
  explorerTxUrl: string;
}

async function fetchTx(txHash: string): Promise<{ tx: any; tx_response: any }> {
  let lastStatus = 0;
  for (let i = 0; i < 10; i++) {
    try {
      const res = await fetch(`${net.rest}/cosmos/tx/v1beta1/txs/${txHash}`);
      lastStatus = res.status;
      if (res.status === 200) {
        const body = (await res.json()) as any;
        if (body?.tx_response) return body;
      }
    } catch {
      lastStatus = 0;
    }
    await new Promise((s) => setTimeout(s, 2000));
  }
  throw new Error(`Transaction not found on ${net.chainId} (HTTP ${lastStatus}).`);
}

async function buildReceipt(): Promise<Receipt> {
  const body = await fetchTx(hash);
  const r = body.tx_response;
  const tx = body.tx;
  const ext = [...(tx.body.extension_options ?? []), ...(tx.body.non_critical_extension_options ?? [])];
  const hyb = ext.find((x: any) => String(x["@type"]).includes("PQCHybridSignature"));
  const verifyEvents: Array<Record<string, string>> = (r.events ?? [])
    .filter((e: any) => e.type === "pqc_hybrid_verify")
    .map((e: any) => Object.fromEntries((e.attributes ?? []).map((a: any) => [a.key, a.value])));
  const firstMsg = tx.body.messages?.[0] ?? {};
  const signer: string = firstMsg.from_address ?? firstMsg.sender ?? verifyEvents[0]?.address ?? "";

  let signerPqcKeyRegistered: boolean | null = null;
  if (signer.startsWith("qor")) {
    try {
      const status = await fetchPqcStatus({ rest: net.rest, address: signer });
      signerPqcKeyRegistered = Boolean((status as any)?.registered);
    } catch {
      signerPqcKeyRegistered = null;
    }
  }

  const verified =
    Number(r.code) === 0 &&
    Boolean(hyb) &&
    verifyEvents.length > 0 &&
    verifyEvents.every((v) => !v.status || v.status.toLowerCase() === "verified");

  return {
    network: netName,
    chainId: net.chainId,
    hash: r.txhash,
    height: String(r.height),
    timestamp: r.timestamp,
    code: Number(r.code),
    gasUsed: String(r.gas_used),
    messages: (tx.body.messages ?? []).map((m: any) => String(m["@type"])),
    memo: tx.body.memo ?? "",
    signer,
    classical: {
      keyType: tx.auth_info?.signer_infos?.[0]?.public_key?.["@type"] ?? "",
      signatureBytes: b64len(tx.signatures?.[0]),
      signatureHexPrefix: b64hex(tx.signatures?.[0]),
    },
    postQuantum: {
      present: Boolean(hyb),
      extensionType: hyb ? String(hyb["@type"]) : null,
      algorithm: hyb ? algoName(String(hyb.algorithm_id)) : null,
      signatureBytes: b64len(hyb?.pqc_signature),
      signatureHexPrefix: b64hex(hyb?.pqc_signature),
    },
    chainVerdict: verifyEvents,
    signerPqcKeyRegistered,
    verified,
    explorerTxUrl: `${net.explorer}/tx/${r.txhash}`,
  };
}

function renderText(rc: Receipt): string {
  const line = "=".repeat(64);
  const rows: Array<[string, string]> = [
    ["Network", `${rc.chainId} (${rc.network})`],
    ["Transaction", rc.hash],
    ["Block / time", `${rc.height} · ${rc.timestamp}`],
    ["Result code", `${rc.code} (0 = success)`],
    ["Messages", rc.messages.join(", ") || "—"],
    ["Signer", rc.signer || "—"],
    ["Classical sig", `secp256k1 · ${rc.classical.signatureBytes} bytes · ${rc.classical.signatureHexPrefix}…`],
    [
      "Post-quantum",
      rc.postQuantum.present
        ? `${rc.postQuantum.algorithm} · ${rc.postQuantum.signatureBytes} bytes · ${rc.postQuantum.signatureHexPrefix}…`
        : "NOT PRESENT",
    ],
    ["Chain verdict", rc.chainVerdict.length ? rc.chainVerdict.map((v) => `pqc_hybrid_verify: ${v.status ?? "?"} (${algoName(v.algorithm_id)})`).join("; ") : "no pqc_hybrid_verify event"],
    ["Signer PQ key", rc.signerPqcKeyRegistered === null ? "unknown" : rc.signerPqcKeyRegistered ? "registered on chain" : "NOT registered"],
    ["Explorer", `${rc.explorerTxUrl} (switch to Testnet)`],
  ];
  const body = rows.map(([k, v]) => `  ${k.padEnd(15)} ${v}`).join("\n");
  return [
    line,
    "  QOREPASS RECEIPT — Q-Day readiness proof",
    line,
    body,
    line,
    rc.verified
      ? "  VERDICT: VERIFIED — signed with two keys (secp256k1 + ML-DSA-87),\n  and the chain's validators confirmed the post-quantum signature."
      : "  VERDICT: NOT A HYBRID TRANSACTION — no post-quantum proof found.",
    line,
  ].join("\n");
}

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function renderHtml(rc: Receipt): string {
  const row = (k: string, v: string) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>QorePass Receipt — ${esc(rc.hash.slice(0, 16))}…</title>
<style>
  body{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;background:#0b0e14;color:#e6e9ef;margin:0;padding:2rem}
  main{max-width:760px;margin:0 auto;background:#12161f;border:1px solid #2a3040;border-radius:12px;padding:1.5rem 2rem}
  h1{font-size:1.25rem;margin:0 0 .25rem} .sub{color:#8b93a5;margin-bottom:1rem}
  table{border-collapse:collapse;width:100%} th,td{text-align:left;padding:.4rem .6rem;border-bottom:1px solid #232836;vertical-align:top;word-break:break-all}
  th{color:#8b93a5;font-weight:600;white-space:nowrap}
  .verdict{margin-top:1rem;padding:.9rem 1rem;border-radius:8px;font-weight:700}
  .ok{background:#0f2e1d;color:#4ade80;border:1px solid #14532d} .bad{background:#2e1414;color:#f87171;border:1px solid #7f1d1d}
  a{color:#7dd3fc}
</style></head><body><main>
<h1>QorePass Receipt</h1>
<div class="sub">Q-Day readiness proof · ${esc(rc.chainId)} (${esc(rc.network)})</div>
<table>
${row("Transaction", rc.hash)}
${row("Block / time", `${rc.height} · ${rc.timestamp}`)}
${row("Result code", `${rc.code} (0 = success)`)}
${row("Messages", rc.messages.join(", ") || "—")}
${row("Signer", rc.signer || "—")}
${row("Classical signature", `secp256k1 · ${rc.classical.signatureBytes} bytes · ${rc.classical.signatureHexPrefix}…`)}
${row("Post-quantum signature", rc.postQuantum.present ? `${rc.postQuantum.algorithm} · ${rc.postQuantum.signatureBytes} bytes · ${rc.postQuantum.signatureHexPrefix}…` : "NOT PRESENT")}
${row("Chain verdict", rc.chainVerdict.length ? rc.chainVerdict.map((v) => `pqc_hybrid_verify: ${v.status ?? "?"} (${algoName(v.algorithm_id)})`).join("; ") : "no pqc_hybrid_verify event")}
${row("Signer PQ key", rc.signerPqcKeyRegistered === null ? "unknown" : rc.signerPqcKeyRegistered ? "registered on chain" : "NOT registered")}
</table>
<div class="verdict ${rc.verified ? "ok" : "bad"}">${rc.verified ? "VERIFIED — two signatures (secp256k1 + ML-DSA-87), confirmed by the chain's validators." : "NOT A HYBRID TRANSACTION — no post-quantum proof found."}</div>
<p>Re-check it yourself: <a href="${esc(rc.explorerTxUrl)}">explorer</a> (switch to Testnet) or
<code>GET ${esc(net.rest)}/cosmos/tx/v1beta1/txs/${esc(rc.hash)}</code> and look for the
<code>PQCHybridSignature</code> extension and the <code>pqc_hybrid_verify</code> event.</p>
</main></body></html>
`;
}

try {
  const receipt = await buildReceipt();
  console.log(renderText(receipt));
  if (save) {
    mkdirSync("receipts", { recursive: true });
    writeFileSync(`receipts/${receipt.hash}.json`, `${JSON.stringify(receipt, null, 2)}\n`);
    writeFileSync(`receipts/${receipt.hash}.html`, renderHtml(receipt));
    console.log(`saved: receipts/${receipt.hash}.json · receipts/${receipt.hash}.html`);
  }
  process.exit(receipt.verified ? 0 : 2);
} catch (err) {
  console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

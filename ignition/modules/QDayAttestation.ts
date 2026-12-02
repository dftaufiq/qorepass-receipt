import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys QDayAttestation. On QoreChain the deployer needs a registered
 * ML-DSA-87 key and a live EVM authorisation window first
 * (see README: npm run window -- open).
 */
export default buildModule("QDayAttestationModule", (m) => {
  const attestation = m.contract("QDayAttestation", []);
  return { attestation };
});

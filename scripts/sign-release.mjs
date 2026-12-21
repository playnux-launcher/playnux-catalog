#!/usr/bin/env node
// Sign catalog entries with the release Ed25519 private key.
//
// Usage:
//   PLAYNUX_SIGNING_KEY=<pkcs8-der-base64> node scripts/sign-release.mjs \
//     [--registry registry.json] [--key-id official-2026-2] [--id <id>]
//
// The canonical payload is:
//   playnux-package-v1\n<id>\n<version>\n<sha256>
// Private keys must stay outside the repository (CI secret / offline key).
import { createPrivateKey, sign } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
let registryPath = "registry.json";
let keyId = "official-2026-2";
let onlyId = "";
let keyBase64 = process.env.PLAYNUX_SIGNING_KEY || "";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--registry") registryPath = args[++i];
  else if (args[i] === "--key-id") keyId = args[++i];
  else if (args[i] === "--id") onlyId = args[++i];
  else if (args[i] === "--key-file") keyBase64 = readFileSync(args[++i], "utf8").trim();
  else {
    console.error(`unknown argument: ${args[i]}`);
    process.exit(1);
  }
}
if (!keyBase64) {
  console.error("missing signing key: set PLAYNUX_SIGNING_KEY or pass --key-file");
  process.exit(1);
}
const privateKey = createPrivateKey({ key: Buffer.from(keyBase64, "base64"), format: "der", type: "pkcs8" });
const registry = JSON.parse(readFileSync(registryPath, "utf8"));
let signed = 0;
for (const entry of registry.entries ?? []) {
  if (onlyId && entry.id !== onlyId) continue;
  const payload = `playnux-package-v1\n${entry.id}\n${entry.version}\n${entry.sha256}`;
  entry.signature = sign(null, Buffer.from(payload), privateKey).toString("base64");
  entry.keyId = keyId;
  signed++;
}
writeFileSync(registryPath, JSON.stringify(registry, null, 2) + "\n");
console.log(`signed ${signed} catalog entr${signed === 1 ? "y" : "ies"} with key ${keyId}`);

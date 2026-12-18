#!/usr/bin/env node
// Generate an Ed25519 release signing key. Store the private key in the release
// CI secret (PLAYNUX_SIGNING_KEY) and put the public key in
// Playnux/core/catalog/signature.go. Never commit the private key.
import { generateKeyPairSync } from "node:crypto";

const { privateKey, publicKey } = generateKeyPairSync("ed25519");
const pkcs8 = privateKey.export({ type: "pkcs8", format: "der" }).toString("base64");
const spki = publicKey.export({ type: "spki", format: "der" }).toString("base64");
const rawPublic = Buffer.from(spki, "base64").subarray(-32).toString("base64");
console.log("PLAYNUX_SIGNING_KEY (PKCS8 DER base64 private key):");
console.log(pkcs8);
console.log("\nPublic key for core/catalog/signature.go (raw 32 bytes base64):");
console.log(rawPublic);

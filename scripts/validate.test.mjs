import assert from "node:assert/strict";
import test from "node:test";

import { validateImmutability, validateRegistry } from "./validate.mjs";

const good = {
  id: "store-x",
  name: "Store X",
  category: "store",
  version: "1.2.0",
  downloadUrl: "https://github.com/acme/plugins/releases/download/v1.2.0/store-x.zip",
  sha256: "a".repeat(64),
  repository: "acme/plugins",
  signature: Buffer.alloc(64).toString("base64"),
  keyId: "official-2026",
};

function registry(entries) {
  return { schemaVersion: 1, entries };
}

test("accepts several plugins and themes in the same repository", () => {
  const errors = validateRegistry(registry([
    good,
    { ...good, id: "meta-y", name: "Meta Y", category: "metadata", version: "0.1.0" },
    { ...good, id: "theme-z", name: "Theme Z", category: "theme", version: "2.0.0" },
  ]));
  assert.deepEqual(errors, []);
});

test("rejects a duplicate id", () => {
  const errors = validateRegistry(registry([good, { ...good, name: "Another" }]));
  assert.match(errors.join("\n"), /duplicate id/);
});

test("rejects a version that is not exact SemVer", () => {
  const errors = validateRegistry(registry([{ ...good, version: "v1.2" }]));
  assert.match(errors.join("\n"), /invalid version/);
});

test("rejects a hash that is not a 64-character lowercase SHA-256", () => {
  const errors = validateRegistry(registry([{ ...good, sha256: "ABC123" }]));
  assert.match(errors.join("\n"), /sha256/);
  const upper = validateRegistry(registry([{ ...good, sha256: "A".repeat(64) }]));
  assert.match(upper.join("\n"), /sha256/);
});

test("requires a valid Ed25519 signature and keyId", () => {
  const missing = validateRegistry(registry([{ ...good, signature: undefined }]));
  assert.match(missing.join("\n"), /signature/);
  const bad = validateRegistry(registry([{ ...good, signature: "not-base64!" }]));
  assert.match(bad.join("\n"), /signature/);
  const key = validateRegistry(registry([{ ...good, keyId: "Bad Key!" }]));
  assert.match(key.join("\n"), /keyId/);
});

test("rejects HTTP downloads and URLs with credentials", () => {
  const insecure = validateRegistry(registry([{ ...good, downloadUrl: "http://example.com/a.zip" }]));
  assert.match(insecure.join("\n"), /HTTPS/);
  const credentials = validateRegistry(registry([{
    ...good,
    downloadUrl: "https://user:pass@example.com/a.zip",
  }]));
  assert.match(credentials.join("\n"), /credentials/);
});

test("accepts an HTTPS long description and rejects an insecure readme URL", () => {
  const valid = validateRegistry(registry([{ ...good, readmeUrl: "https://raw.githubusercontent.com/acme/plugins/main/store-x/README.md" }]));
  assert.deepEqual(valid, []);
  const insecure = validateRegistry(registry([{ ...good, readmeUrl: "http://example.com/README.md" }]));
  assert.match(insecure.join("\n"), /readmeUrl.*HTTPS/);
});

test("rejects an unknown category and a malformed repository", () => {
  const errors = validateRegistry(registry([{ ...good, category: "emulator", repository: "acme" }]));
  assert.match(errors.join("\n"), /invalid category/);
  assert.match(errors.join("\n"), /owner\/repo/);
});

test("rejects changing the hash of an already published version", () => {
  const published = { ...good, version: "1.2.0", sha256: "b".repeat(64) };
  const changed = { ...good, version: "1.2.0", sha256: "c".repeat(64) };
  const errors = validateImmutability(registry([changed]), registry([published]));
  assert.match(errors.join("\n"), /already published/);
});

test("accepts an update that bumps the version and the hash", () => {
  const published = { ...good, version: "1.2.0", sha256: "b".repeat(64) };
  const next = { ...good, version: "1.3.0", sha256: "c".repeat(64) };
  assert.deepEqual(validateImmutability(registry([next]), registry([published])), []);
});

test("rejects a version downgrade", () => {
  const published = { ...good, version: "2.0.0" };
  const next = { ...good, version: "1.9.9" };
  const errors = validateImmutability(registry([next]), registry([published]));
  assert.match(errors.join("\n"), /older than the published/);
});

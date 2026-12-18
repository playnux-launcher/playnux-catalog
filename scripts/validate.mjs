#!/usr/bin/env node
// Catalog validator. Runs on every Pull Request.
//
// Main rule: a published entry is immutable. The version and SHA-256 approved in
// the merge are the only ones Playnux accepts. To update, publish a new SemVer
// version and open another PR.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ID = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const SEMVER = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const SHA256 = /^[a-f0-9]{64}$/;
const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const CATEGORIES = new Set(["store", "metadata", "misc", "theme"]);
const KEY_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;

function fail(errors, message) {
  errors.push(message);
}

function validateUrl(errors, where, value, field = "downloadUrl") {
  if (typeof value !== "string" || value.length === 0) {
    fail(errors, `${where}: ${field} is required`);
    return;
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    fail(errors, `${where}: ${field} is not a valid URL`);
    return;
  }
  if (url.protocol !== "https:") {
    fail(errors, `${where}: ${field} must use HTTPS`);
  }
  if (url.username || url.password) {
    fail(errors, `${where}: ${field} cannot contain credentials`);
  }
}

function semverParts(version) {
  const [core, pre = ""] = version.split("+")[0].split(/-(.*)/s);
  const [major, minor, patch] = core.split(".").map(Number);
  return { major, minor, patch, pre };
}

/** Compare SemVer. Returns <0, 0, or >0. */
export function compareSemver(left, right) {
  const a = semverParts(left);
  const b = semverParts(right);
  for (const key of ["major", "minor", "patch"]) {
    if (a[key] !== b[key]) return a[key] - b[key];
  }
  if (a.pre === b.pre) return 0;
  if (!a.pre) return 1;
  if (!b.pre) return -1;
  return a.pre < b.pre ? -1 : 1;
}

/**
 * Validate the whole registry and return the list of errors (empty = approved).
 * @param {unknown} registry
 * @returns {string[]}
 */
export function validateRegistry(registry) {
  const errors = [];
  if (!registry || typeof registry !== "object" || Array.isArray(registry)) {
    return ["registry.json must be an object"];
  }
  if (registry.schemaVersion !== 1) {
    fail(errors, "schemaVersion must be 1");
  }
  if (!Array.isArray(registry.entries)) {
    fail(errors, "entries must be a list");
    return errors;
  }

  const seen = new Map();
  registry.entries.forEach((entry, index) => {
    const where = `entries[${index}]${entry?.id ? ` (${entry.id})` : ""}`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      fail(errors, `${where}: entry must be an object`);
      return;
    }

    if (typeof entry.id !== "string" || !ID.test(entry.id)) {
      fail(errors, `${where}: invalid id (use lowercase letters, numbers, period, hyphen, or _)`);
    } else if (seen.has(entry.id)) {
      fail(errors, `${where}: duplicate id; already exists at entries[${seen.get(entry.id)}]`);
    } else {
      seen.set(entry.id, index);
    }

    if (typeof entry.name !== "string" || entry.name.trim().length === 0) {
      fail(errors, `${where}: name is required`);
    }
    if (!CATEGORIES.has(entry.category)) {
      fail(errors, `${where}: invalid category (use store, metadata, misc, or theme)`);
    }
    if (typeof entry.version !== "string" || !SEMVER.test(entry.version)) {
      fail(errors, `${where}: invalid version; use exact SemVer without a v prefix (e.g. 1.2.0)`);
    }
    validateUrl(errors, where, entry.downloadUrl);
    if (typeof entry.sha256 !== "string" || !SHA256.test(entry.sha256)) {
      fail(errors, `${where}: sha256 must have 64 lowercase hex characters`);
    }
    if (typeof entry.signature !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(entry.signature) ||
        Buffer.from(entry.signature, "base64").length !== 64) {
      fail(errors, `${where}: signature must be a 64-byte base64 Ed25519 signature`);
    }
    if (entry.keyId !== undefined && (typeof entry.keyId !== "string" || !KEY_ID.test(entry.keyId))) {
      fail(errors, `${where}: invalid keyId`);
    }
    if (entry.repository !== undefined && (typeof entry.repository !== "string" || !REPOSITORY.test(entry.repository))) {
      fail(errors, `${where}: repository must use the owner/repo format`);
    }
    if (entry.homepage !== undefined) {
      validateUrl(errors, where, entry.homepage, "homepage");
    }
    if (entry.readmeUrl !== undefined) {
      validateUrl(errors, where, entry.readmeUrl, "readmeUrl");
      if (typeof entry.readmeUrl === "string" && entry.readmeUrl.length > 2048) {
        fail(errors, `${where}: readmeUrl must be at most 2048 characters`);
      }
    }
    if (entry.description !== undefined && (typeof entry.description !== "string" || entry.description.length > 280)) {
      fail(errors, `${where}: description must be at most 280 characters`);
    }
  });

  // Repositories may host several items. This is intentional: the same owner/repo
  // may contain plugins/store-x, plugins/meta-y, and themes/theme-z, each with its
  // own id, version, artifact, and hash.
  return errors;
}

/**
 * Compare the new registry with the one on the base branch. A published version
 * cannot change hash/URL; to update, the author must bump the version and go
 * through another PR.
 * @param {unknown} next
 * @param {unknown} previous
 * @returns {string[]}
 */
export function validateImmutability(next, previous) {
  const errors = [];
  if (!previous || !Array.isArray(previous.entries) || !next || !Array.isArray(next.entries)) {
    return errors;
  }
  const before = new Map(previous.entries.filter((entry) => entry && typeof entry.id === "string").map((entry) => [entry.id, entry]));
  for (const entry of next.entries) {
    if (!entry || typeof entry.id !== "string") continue;
    const old = before.get(entry.id);
    if (!old || typeof old.version !== "string") continue;
    if (typeof entry.version === "string" && compareSemver(entry.version, old.version) < 0) {
      fail(errors, `${entry.id}: version ${entry.version} is older than the published ${old.version}`);
      continue;
    }
    if (entry.version === old.version && (entry.sha256 !== old.sha256 || entry.downloadUrl !== old.downloadUrl || entry.signature !== old.signature || entry.keyId !== old.keyId)) {
      fail(errors, `${entry.id}: version ${old.version} was already published; bump the version instead of changing the hash/URL`);
    }
  }
  return errors;
}

function main() {
  const file = process.argv[2] || "registry.json";
  const previousFile = process.argv[3];
  let registry;
  let previous = null;
  try {
    registry = JSON.parse(readFileSync(file, "utf8"));
    if (previousFile) previous = JSON.parse(readFileSync(previousFile, "utf8"));
  } catch (error) {
    console.error(`✗ ${file}: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  const errors = validateRegistry(registry);
  if (previous) errors.push(...validateImmutability(registry, previous));
  if (errors.length > 0) {
    console.error(`✗ ${file} rejected:`);
    for (const error of errors) console.error(`  - ${error}`);
    process.exitCode = 1;
    return;
  }
  console.log(`✓ ${file}: ${registry.entries.length} valid entry(ies)`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main();
}

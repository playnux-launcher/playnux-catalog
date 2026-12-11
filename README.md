# Playnux Catalog

Official catalog of Playnux plugins and themes. The application only accepts what
is in this `registry.json`, with the **exact version** and **exact SHA-256**
approved when the Pull Request is merged.

## What goes into the catalog

The catalog lists only **external** plugins and themes already published as an
artifact in a Release. Playnux embeds only local/manual support; stores and
metadata are installed as `plugin.so` and loaded at runtime.

## `registry.json` format

```json
{
  "schemaVersion": 1,
  "entries": [
    {
      "id": "store-x",
      "name": "Store X",
      "category": "store",
      "version": "1.2.0",
      "downloadUrl": "https://github.com/playnux-launcher/playnux-plugins/releases/download/v1.2.0/store-x-1.2.0.zip",
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "repository": "playnux-launcher/playnux-plugins",
      "author": "Acme",
      "description": "Store X for Playnux.",
      "homepage": "https://github.com/playnux-launcher/playnux-plugins",
      "icon": "https://raw.githubusercontent.com/playnux-launcher/playnux-plugins/main/store-x.png",
      "updated": "2026-12-04"
    }
  ]
}
```

Required fields: `id`, `name`, `category`, `version`, `downloadUrl`, `sha256`.
`repository`, `description`, and `homepage` are recommended.

`author`, `icon`, and `updated` are optional and feed the store card: `author`
is the person or team, `icon` is an HTTPS URL of a square image, and `updated`
is the release date (`YYYY-MM-DD`) shown as the last update.
`reviewStatus` and `reviewVersion` are normally omitted. Set them to
`"investigating"` and the exact current package version when maintainers have
started a broader review after repeated reports; Playnux then displays a warning
while leaving the download available. The warning automatically expires when a
new version is published because its version no longer matches. Keep it on the
new version only if the investigation still applies; remove it after resolution.

## Plugin and theme reports

The Playnux settings page opens a report as a GitHub issue. When the entry
declares a GitHub repository (`repository`, falling back to `homepage`), the
issue opens in that repository's new-issue page. Otherwise it opens here in the
catalog repository with the `plugin_report.md` template. A package repository
receives the same prefilled text but not the catalog template, which only exists
here.

Every report is prefilled with the package name, ID, category, installed
version, Playnux version, operating system, whether the package is listed in the
official catalog, the declared repository, and system details (processor
threads, graphics card, screen, and language). Up to three recent Playnux
errors are included when available. The description is left for the user to
write. To prefill GitHub's form, Playnux puts this content in the issue page
URL. Opening that page sends the URL, including its prefilled content, to
GitHub before the issue is submitted; the content is not sent to Playnux's
servers. Review the URL and form before submitting, and do not include secrets
or other sensitive information in a report.

Reports are reviewed by maintainers; issue counts are checked
manually because the catalog has no report service. Two independent reports
start a quiet recheck. If further reports arrive while it is being checked,
maintainers can set `reviewStatus` to `investigating` and `reviewVersion` to the
current version in a registry PR so the store shows a warning. This status never
blocks downloads. A new package version starts a new report cycle; its version
will no longer match `reviewVersion`, so the old warning clears automatically.
Keep the warning on the new version only if the investigation still applies.

- `id`: unique forever. Lowercase letters, numbers, `.`, `-`, and `_`.
- `category`: `store`, `metadata`, `misc`, or `theme`. Manifest `utility` and
  `compatibility` plugins are published as `misc`.
- `version`: exact SemVer, without `v` (`1.2.0`, `2.0.0-beta.1`).
- `downloadUrl`: direct HTTPS URL of the Release artifact.
- `sha256`: 64 **lowercase** hex characters for the exact file.

The full JSON Schema is in [`schema/registry.schema.json`](schema/registry.schema.json).

## Several plugins in the same repository

This is allowed and encouraged. Each item has its own entry, even when all of them
point to `playnux-launcher/playnux-plugins`:

```json
{
  "schemaVersion": 1,
  "entries": [
    { "id": "store-x", "category": "store", "repository": "playnux-launcher/playnux-plugins", "...": "..." },
    { "id": "meta-y", "category": "metadata", "repository": "playnux-launcher/playnux-plugins", "...": "..." },
    { "id": "theme-z", "category": "theme", "repository": "playnux-launcher/playnux-plugins", "...": "..." }
  ]
}
```

The `id` is the identity; the repository is only the origin. One PR can add or
update several items from the same repository, as long as each item has its own
artifact, version, and hash.

## Update rules (anti-tampering)

1. Every change goes through a Pull Request.
2. CI runs `node scripts/validate.mjs` and rejects an invalid version, invalid
   hash, duplicate id, HTTP URL, or unknown category.
3. CI compares against the base branch's `registry.json` and rejects:
   - the same version with a different hash or URL;
   - a version downgrade.
4. To update, bump the version, build a new artifact, compute the SHA-256, and open
   a PR. The old version remains untouched.
5. Playnux downloads only the URL and hash from the entry. If the file changes,
   the hash does not match and installation is rejected.

```bash
sha256sum store-x-1.2.0.zip
```

## Testing locally

```bash
node scripts/validate.mjs
node --test scripts/validate.test.mjs
```

To simulate the immutability check, download the registry from `main` to a
temporary file and pass it as the second argument:

```bash
node scripts/validate.mjs registry.json .base-registry.json
```

## Folders

- [`schema/`](schema/) — JSON Schema for the registry.
- [`scripts/`](scripts/) — validator and tests used by CI.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — PR step-by-step and checklist.
- [`SECURITY.md`](SECURITY.md) — what the catalog guarantees and what it does
  not.

Templates, contracts, and `make pack` live in the [**Playnux-SDK**](https://github.com/playnux-launcher/playnux-SDK) repository,
not in the catalog. This repository only contains what was approved.

# How to publish a plugin or theme

## Before opening the PR

- [ ] The artifact is in a Release in your repository, published over HTTPS.
- [ ] The artifact version is SemVer (`1.2.0`) and **greater** than the previous
      one.
- [ ] The SHA-256 was computed from the final file: `sha256sum file.zip`.
- [ ] Does the `id` already exist? If so, it is the **same** project and you
      bumped the version.
- [ ] Is the `id` new? Check that nobody else uses that identifier.
- [ ] You read the contracts and limits in the [**Playnux-SDK**](https://github.com/playnux-launcher/playnux-SDK) repository
      (`docs/CONTRACTS.md`) and used `make pack` to generate the hash.

## Step by step

1. Fork the catalog and create a branch.
2. Edit `registry.json`.
3. Run:

   ```bash
   node scripts/validate.mjs
   node --test scripts/validate.test.mjs
   ```

4. Open the PR describing:
   - what the plugin/theme does;
   - the published version;
   - the Release link;
   - the command used to generate the SHA-256.
5. CI compares against the base branch. If the same version appears with another
   hash, the PR is rejected. Do not try to bypass it: bump the version.
6. After the merge, the item is accepted by Playnux.

## What is not accepted

- A version with a `v` prefix, a range (`^1.2.0`), or free-form text.
- A hash from another file, an old hash, or a hash generated before packaging.
- An `http://` URL, a URL shortener, a link with a username/password, or an HTML
  page instead of the file.
- Reusing another project's `id`.
- Replacing the artifact of an already published version.
- A version downgrade.
- Content that violates copyright or runs code without the user knowing.

## Review

The maintainer checks the `registry.json` diff, the Release link, and the hash.
CI is mandatory but does not replace human review: a valid hash only proves that
the file is the one that was submitted, not that it is safe.

# Catalog security

## What the catalog guarantees

- Playnux installs only the **exact artifact** whose SHA-256 is in `registry.json`.
- The displayed version is the version approved in the merge; there is no moving
  "latest".
- If the package changes after the merge while keeping the same version, the hash
  changes and installation is rejected.
- Every change goes through a Pull Request and the immutability CI.

## What the catalog does NOT guarantee

- That the plugin code is safe. The hash proves integrity, not intent.
- That the repository author is trustworthy. PR review is human.
- That a plugin will not request excessive permissions. The capabilities declared
  in the manifest limit what the Core provides.
- That the download is anonymous. GitHub sees the IP of whoever downloads, as with
  any Release.

## Plugin sandbox limits

Plugins receive only the capabilities declared in the manifest:

- `filesystem`: file search and reads executed by the Core, with size, depth, and
  quantity limits.
- `web_login`: the store's official login window.
- `library` / `launch`: games and launch commands.
- `info` / `artwork`: metadata and images.

The plugin never receives a refresh token: the Core refreshes OAuth and provides
only the access token. Settings marked as secret are encrypted and never return to
the UI.

Themes are visual packages: CSS, fonts, and images. A theme cannot execute
JavaScript, make network requests, or modify the database.

## Reporting

Open a private issue for the catalog maintainers with the suspicious `id`,
version, and hash. Do not publish exploits in a public issue.

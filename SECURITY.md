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
- That a plugin will not declare more capabilities than it needs. The declared
  capabilities limit what the Core provides, not what native code can do on its
  own.
- That the download is anonymous. GitHub sees the IP of whoever downloads, as with
  any Release.

## Plugin access limits

A plugin is native Go code opened with `plugin.Open` **inside the Playnux
process**. It is not sandboxed: it runs as the same user, with the same files,
network, and processes the user has, whether or not the manifest declares a
capability. A bug or malicious plugin can crash the app or read anything the user
can. This is why the catalog relies on review plus the exact hash, not on
isolation.

The manifest capabilities gate what the **Core** hands over:

- `filesystem`: file search and reads executed by the Core, with size, depth, and
  quantity limits; the interface is only given to a plugin that declares it.
- `web_login`: the store's official login window.
- `library` / `launch`: games and launch commands.
- `info` / `artwork`: metadata and images.

The plugin never receives a refresh token: the Core refreshes OAuth and provides
only the access token. Settings marked as secret are encrypted and never return to
the UI.

## Theme packages

A theme is a manifest plus CSS and, optionally, an HTML frontend. The Core
rejects a theme package that carries native code (`.so`) when it installs it, and
the catalog review rejects such a package. A theme never gets the Core, database,
filesystem, or credentials.

An HTML theme runs in a separate frame with `sandbox="allow-scripts"`, so it has
an opaque origin and no access to the Playnux DOM, cookies, storage, or host
bindings. The entry response also sets `Content-Security-Policy: sandbox
allow-scripts; default-src 'none'` with only the package's own scripts and
styles, `https:` images and media, `data:`/local fonts, and `blob:` media:

- `fetch`, `XMLHttpRequest`, and WebSocket have no `connect-src`, so scripted
  network calls are blocked, and so are forms;
- remote images, media, and fonts are still allowed over `https:`, so a theme can
  trigger requests through them (a tracking pixel, for example) and observe what
  it loaded;
- every app action goes through the validated message bridge (`launch`,
  `install`, `favorite`, `properties`, native screens), and the host keeps
  confirmation, progress, and errors.

What that means in practice: no native code, no app data or credentials, no
database access, and no scripted network. It does **not** mean the theme cannot
run JavaScript or reach the network at all — its own scripts run, and remote
images and media are fetched with the page.

## Reporting

Open a private issue for the catalog maintainers with the suspicious `id`,
version, and hash. Do not publish exploits in a public issue.

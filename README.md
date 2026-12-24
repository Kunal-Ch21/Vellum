<!--
Vellum project attribution
Project maintainer: KUNAL CHERALA
Canonical repository: https://github.com/Kunal-Ch21/Vellum
Third-party notices and licenses remain applicable.
-->

# Vellum — a little room for big ideas

A local-first notebook with a visual Canvas and an optional AI Mode, for Windows, Android and the web.

- **Download:** [latest release](https://github.com/Kunal-Ch21/Vellum/releases/latest)
- **What changed:** the roadmap page on the website (`/roadmap`), from [`releases.json`](releases.json)
- **Using the app:** open **Help** inside Vellum; it can also save the full Markdown guide, with examples you can give to another AI.

## What is in this repository

This is the source code. Installers are not stored here; they are on the Releases page.

| Path                            | What it is                                                |
| ------------------------------- | --------------------------------------------------------- |
| `releases.json`                 | **The one file to edit for a new version**                |
| `src/`                          | The app and the website                                   |
| `public/`                       | Fonts, sounds, screenshots and the on-device search model |
| `desktop/`                      | Windows (Electron) shell and installer                    |
| `android/`                      | Android (Capacitor) project                               |
| `scripts/`                      | Build helpers                                             |
| `.github/workflows/release.yml` | Builds the installers and drafts the release              |

## Publishing a new version

1. Add a new entry at the **top** of `releases.json`: a higher `version` and `build`, with `date`, `title`, `kind` (`major`, `feature` or `patch`), `summary` and `changes`. Commit it to `main`.
2. GitHub Actions builds the Windows installer and creates a **draft** release with `update.json` and checksums.
3. Test the files, then press **Publish release**. The website download buttons and the in-app update check pick it up. Nothing else needs editing.

**Android** is built by the workflow only if the repository secret `ANDROID_KEYSTORE_BASE64` holds your signing keystore (base64 of a `debug.keystore` with the standard Android debug alias and passwords). Keep that file safe and never commit it. Without it, build the APK yourself, attach it to the draft, and run `node scripts/update-manifest.mjs` over the files in `release-assets/` to refresh `update.json`.

## Run it locally

Needs Node.js 22.12 or newer.

```bash
npm ci
npm run dev            # website at /, app at /app, roadmap at /roadmap
npm test
npm run build && npm start
npm run dist:win       # Windows installer, on Windows
npm run android:sync   # then: cd android && ./gradlew assembleDebug  (JDK 21, SDK 35)
```

`./gradlew assembleDebug -Ppreview` makes a copy that installs beside the normal app, for testing.

Website deployment (Vercel): framework Vite, build `npm run build`, output `dist`.

Attribution and third-party notices are in [NOTICE.md](NOTICE.md).

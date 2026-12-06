# Vellum 2.0 validation

## Baseline and preservation

The implementation baseline is the uploaded `w5-1.zip` from `Kunal-Ch21/public`, not the earlier Vellum editor. Source provenance is recorded separately. The original 45 tests remain; four additional persistence/preservation tests bring the total to **49 passing tests**.

All original board/content feature families remain. The app was not replaced with a marketing mockup; the website's playground mounts the same Board component and editors with separate sample storage.

## Completed checks

- `npm run typecheck`: zero TypeScript errors.
- `npm run build`: production Vite build and offline shell generation passed.
- `npm test`: all 49 tests passed. Includes original formula/math, content normalization, image/print/import behavior and task Find coverage; added tests cover batched store changes, demo isolation, storage failure warnings, and original v6 backup compatibility/connections.
- `npm run test:browser`: passed with no page errors. Covers website theme persistence, constellation interaction, real screenshot assets, isolated live demo/reset, clean real workspace, task create/edit/reload persistence, modal focus containment, title double-click menu, keyboard card resizing, origin/nearest-task controls, real JSON backup download, merge import preserving existing tasks, Trash selection/restore, interactive custom 404, five widths (360/390/768/1024/1440), mobile dialog bounds, and each published installer's byte length/SHA-256 against its manifest.
- Production PWA: after service-worker activation, a real note survived a completely offline reload and opened in the expanded task view. All app JavaScript chunks/fonts are precached; installer downloads are deliberately not cached.
- Static production server: unknown routes return **HTTP 404** and render the themed error page; `/app` and `/demo` resolve successfully.
- `npm run screenshots`: three screenshots captured from the actual sample canvas, note/table/chart view, and function-graph view. The website uses these captures, not generated images of an imagined app.
- Linux Electron runtime under Xvfb: bundled app launched, created/saved a task, exported an actual native JSON backup, and restored the note after a full process restart. Verified `nodeIntegration: false`, `contextIsolation: true`, and `sandbox: true` in web preferences. The Linux CI launch uses `--no-sandbox` only for the restricted test container; that flag is not in the distributed app.
- Android Gradle `assembleDebug`: **successful** with JDK 21, SDK/build-tools 35. Package ID `com.kcstudio.vellum`, version 2.0.0, minimum API 23 and target API 35. `apksigner verify` passed; APK is development-signed. Android native backup sharing, app lifecycle/back handling, and a Java print-service bridge are included and compiled.
- Windows: Electron Builder successfully generated an **unsigned x64 NSIS installer** on Linux using Wine/NSIS. The executable is branded; only the English UI language pack is bundled (the source UI is English). Installer signature warnings are disclosed by the website. The file is a real installer, not a renamed ZIP or source archive.
- Production dependency audit after updating the unused vulnerable Zod dependency: zero production vulnerabilities reported by `npm audit --omit=dev` in this workspace. This is a point-in-time automated audit, not a security guarantee.

## Not verified / release boundaries

**Do not describe these installers as production-certified or fully device-tested.**

- No physical Windows installation, uninstallation, upgrade, SmartScreen reputation, native printer, file association or code-signing verification was performed. The Linux Electron smoke test does not substitute for those Windows checks.
- No physical Android/emulator run was performed. File picking, share-sheet destinations, Android printing, keyboard/gesture behavior, WebView compatibility, app upgrade and data retention need device testing.
- Android APK uses a development key. A durable owner-controlled release keystore and incremented version codes are required before production distribution. A differently signed future build will require uninstalling this preview; export notes first.
- Windows installer is unsigned. No Windows signing identity or certificate was fabricated.
- The app remains local-first, with browser localStorage capacity limits and JSON backup transfer. No automatic cloud sync, encryption-at-rest, old Vellum binary format, or native auto-updater is claimed.
- The static site is running locally in the shared preview. Nothing has been pushed to GitHub or deployed to Vercel by this session.

The source package excludes duplicate installer binaries. Completed files and checksums are provided separately and served by the working preview's download buttons. Rebuild or supply the binaries when deploying the source elsewhere.

## 2.0.1 follow-up

The embedded `/demo` is now a deliberately limited playground. Full-feature browser regression seeds the full `/app` with disposable sample data; demo tests separately verify the constraints. `npm run test:interactions` covers persistent hover tiles at top and downloads, non-linking demo branding, accidental nested-home recovery, blocked sample Markdown navigation, absent advanced/destructive actions, welcome-note text editing, shortcut restrictions, reset/storage isolation, workflow click/arrow keys, screenshot lightbox/Escape, back-to-top, reduced-motion handling and mobile guided-editor bounds. Matching vector branding and genuine full-app screenshots are used across the website. See CHANGELOG.md for installer compression details.

Final Windows 2.0.1 NSIS size: **105,024,494 bytes (100.16 MiB)**, compared with 112,712,902 bytes (107.49 MiB) for 2.0.0 — **6.82% smaller**, with the same bundled Electron/Chromium runtime. `7zz t` passed for the finished NSIS executable. The claimed reduction is installer/download size, not a claim of a smaller Chromium installation.

The finished NSIS payload (`$PLUGINSDIR/app-64.7z`) was separately extracted and tested: all 20 payload files passed archive CRC/decompression checks. The final Android 2.0.1 build succeeded (versionCode 2), with the new matching launcher/splash icons and verified APK signature. Windows/Linux shell tests do not imply physical target-device certification.

Interaction regression tests first exercise the hover field and screenshot/workflow interactions with normal motion, then enable the supported reduced-motion mode for deterministic cross-frame focus/scroll assertions. Repeated runs passed in that configuration. Earlier unbounded smooth-scroll automation was flaky; it was not counted as a passing run.

Preview-host fix: tested a cross-origin outer iframe (ports 3000/3100) containing the homepage and its own nested playground. The homepage stays on the website; only a frame explicitly named `vellum-guided-demo` redirects accidental website navigation back to `/demo`. External host/preview frames are no longer mistaken for the playground.

## Liquid-theme and interaction update

`npm run test:motion` verifies both liquid directions, 25 curved-edge keyframes, cleanup, sun/moon state, click-only hero angle stability across pointer entry/exit, keyboard activation, direct idea selection, keyboard screenshot tabs, FAQ state, reduced motion, no-View-Transition fallback and mobile bounds. A separate real HTTP outer host tests the cross-origin embedded website preview, pauses the curved sheet for screenshot inspection, switches both directions, resizes during a transition, and navigates to the app: no renderer crash or leftover overlay. The iframe test uses a real local HTTP response rather than a mocked public response to avoid Chromium Local Network Access blocking the test itself.

The original full browser regression and 49 unit tests still pass. Native installer binaries remain version 2.0.1 from the prior build; this request updated the website and source only.

## Screenshot placement and glowing hero follow-up

`npm run test:gallery` passed at 1440×900, 1366×768, 1024×768, 768×1024, 390×844, 844×390 and 360×640. Checks compare dialog center to viewport center within two pixels, bound the image inside its stage, verify that close/navigation controls remain on-screen, switch slides with buttons/thumbnails/arrow keys, and verify Escape/focus restoration and scroll unlocking. Actual desktop/mobile screenshots were visually reviewed; the phone viewer fits its image rather than stretching to a mostly empty full-screen panel. All five icon buttons retain their selected glow after pointer exit, and the constellation SVG transform stays `none`. Existing motion regression was updated to the new no-rotation specification and asserts cubic curves for every connector.

## Interaction audio / musical 404 follow-up

- `npm run build`, all **49** unit tests, `test:audio`, `test:browser`, `test:interactions`, `test:gallery`, and `test:motion` (direct plus cross-origin embedded preview) passed after the audio update. Existing installer integrity assertions still pass; installer binaries were not changed.
- Audio browser test checks no autoplay, user-initiated UI synthesis, persistent UI mute, independently controlled soundtrack, actual Ogg decoding/progress and 26.667-second duration, looping flag, play/pause, volume/mute, spark/signal feedback, reduced motion, five responsive widths, route cleanup, real HTTP404 and CC0 license. No page errors.
- Additional real service-worker check: after first successful precache, switched the browser context fully offline. A request for audio bytes 0–99 returned206 with the correct100 bytes/Content-Range, and the cached soundtrack played with advancing currentTime. Server byte-range check also returned206 correctly.
- Visually reviewed desktop/mobile light mode and desktop dark mode. Gallery remains centered and homepage hero remains stationary; rotation is confined to the404 artwork.
- Track provenance/license: `public/audio/LICENSE.txt`; regeneration: install Python `numpy` and `soundfile` (with a libsndfile build supporting MP3), then run `python scripts/compose-music.py` from the project root. No source-site audio or third-party sample recordings are used.
- Native boundary: updated source includes app-toolbar UI mute and desktop audio MIME types, but existing2.0.1 EXE/APK assets predate this change. Rebuild/retest those targets to ship the new audio in installed applications.

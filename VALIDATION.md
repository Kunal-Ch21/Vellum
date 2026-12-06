> **Current release:** [2.6.0 validation](VALIDATION-2.6.md). Earlier sections below are historical.

> **Current release:** [2.5.0 validation](VALIDATION-2.5.md). Everything below is a historical validation log and does not identify the current artifacts.

# Website theme/demo follow-up

`theme-demo-test.mjs` passes: real theme-specific captures on desktop/mobile and gallery/cover; live sample iframe theme sync with preserved frame identity and edited content; reset, reload, standalone demo theme; unchanged private configuration; rejection of child-sent theme messages. Production build and 78 unit tests pass. Browser/gallery/interaction/motion/device-preview/spacing regressions pass. Dark screenshots were captured from the actual Forest app palette, not generated or color-inverted.

The native binaries below remain the previously validated 2.1.0 build; this follow-up changes the website and guided demo only.

# Current 2.1.0 build 2026120502 validation

The section below supersedes earlier artifact hashes and removed-UI assertions later in this historical log.

## Passed

- TypeScript / Vite production build.
- **78 tests across 8 unit-test files** including new selection-center/radial-side/collision/cyclic/disconnected cases.
- `test:notebook`: Notes default, flat folder/note lifecycle and reorder/moves, read/edit/raw, viewport navigation, migration and >7 MiB content.
- `test:arrangement`: pane resize persistence, due ordering, pointer reorder, directed trees, submenu bounds, movement undo/redo, no phantom edge selection and folder purge.
- `test:polish`: note mentions, literal inline slash, multi-selection, .vlm/DOCX/Markdown/HTML/text/PDF exports, per-folder Canvas, Trash; extended 32 palette/mode combinations, six widths, edge-only deletion and group position persistence. Old tests asserting the removed storage UI were updated to the intended current behavior, not retained as false failures.
- `scripts/history-views-test.mjs`: edit metadata in Notes, undo/redo in Canvas, verify same state back in Notes.
- `scripts/next-notebook-test.mjs`: literal slash/Escape/replacement, no Add block CTA, Ctrl+Space italic, find bounds, Settings tabs/no quota bar, full editor and pane recovery.
- `scripts/folder-storage-test.mjs`: mocked native folder primary over stale cache, migration and recovery after inaccessible folder.
- `scripts/native-folder-test.mjs`: actual Linux Electron picker grant, actual .vlm filesystem save, live external original edits, missing original and reconnect to the same link ID. Test originals are not copied into workspace data.
- `scripts/association-test.mjs`: actual Electron launch with .vlm argument, explicit merge/replace prompt and successful merge without silent data replacement.
- `scripts/update-validation-test.mjs`: updater scoped sender rejection, per-platform envelope, current/newer internal build, foreign URL / invalid size / malformed hash rejection. Uses mocked fetch; it does **not** claim end-to-end remote updating.
- `test:desktop`: actual Linux Electron frameless window/scoped preload/no native menu, save barrier, download and persistence across restart.
- `test:browser`: website assets/themes/demo isolation, clean private app, edit/persist/import/Trash, responsive layouts and download integrity.
- `test:motion` / `test:gallery`: curved theme transitions, embedded cross-origin preview cleanup, stationary hero icons and seven-size gallery navigation.
- `test:interactions` and `test:audio`: website/demo interaction isolation, screenshot viewer, reduced motion, user-initiated original music and UI sound/mute controls.
- `scripts/folder-without-cache-test.mjs`: native-folder initialization, saves and reload with IndexedDB entirely unavailable and recovery cache cleared (mock native disk).
- Cross-view history now also includes note content/metadata/status/delete/restore, with per-property deltas preserving unrelated edits and status-column repair.
- Updated real screenshots captured from the current app/sample data.
- Windows electron-builder NSIS build with original custom dark welcome artwork; EXE extraction and embedded app-64.7z CRC/archive test passed.
- Android offline Gradle assembleDebug: **BUILD SUCCESSFUL**, 168 tasks. Actual final APK re-aligned and re-signed with the retained preview certificate; v1/v2/v3 verification passed. Manifest versionName 2.1.0, versionCode 2026120502, minSdk 23, targetSdk 35.

## Current artifact integrity

| File | Bytes | SHA-256 |
|---|---:|---|
| Vellum-2.1.0-Windows-x64-Setup.exe | 105591439 | 4889f1e8c8b24951d17cfa23873010d79942402ce8b6711a7e31b3e405ddc94b |
| Vellum-2.1.0-Android-preview.apk | 5210372 | bbcc2ae76f2b2f741168bc6c027b17da4f27e9504671bfbfe732c220c972b1ac |

Android retained signing-certificate SHA-256: `33dc859a5e4cb6c0285538ecd367dcb1b756b0a5fcfbea506e5a38f1b66be4bc`. Development signing is not production publisher certification. Windows is unsigned.

## Explicitly unverified / limitations

- No physical Windows/Android device. Native Windows installer appearance/install/uninstall, real upgrade/preserved data, Android SAF providers and keyboard/system-bar/installer interactions still require target-device checks.
- No remote push or release upload. The network updater cannot be claimed operational until update.json and the matching binaries are published. Download/install/restart has not been exercised end to end. Hash checks do not independently authenticate a publisher.
- Android system document providers can fail or lack atomic replacement. A last-good backup and app recovery cache are used, not a claim of universal transactional filesystem durability. Do not clear app data before reconnecting unsaved work.
- Browser folder/original-file APIs require a compatible browser and explicit permissions. They do not give unrestricted disk access. Android file association depends on MIME/provider behavior, including whether opening an existing app passes the intent as expected.
- Generic complex charts/graph parameter manipulation and all device-specific multi-touch behavior are not exhaustively tested by the listed regressions.

---

## Historical validation log (older builds)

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

## 2.1.0 notebook / native-shell update

- Final production build/typecheck passed. All **56** unit tests passed (49 original/preservation plus7 notebook-model checks).
- `test:notebook`: passed. Covers notes as default, folder create/rename/reorder/delete/restore, note menu/drag reorder, moving notes, Trash recovery, formatted Markdown/raw edit and read-only controls, Canvas toggle and pointer-position context creation, keyboard actions, six viewport sizes/mobile pane navigation/always-visible touch actions, IndexedDB restart persistence, actual7MiB imported content save/reload, and legacy board migration.
- Additional browser checks: a corrupt legacy config did not discard the5 migrated original sample notes; real service-worker/offline reload restored a newly saved IndexedDB note.
- Existing browser, interaction, audio, gallery and direct/cross-origin motion suites passed with updated expectations for notes as the default view. All original canvas editor/formula/task/backup regressions remain. Installer response hashes are checked against the new manifest.
- Linux Electron under Xvfb: custom titlebar rendered, application menu absent, sandbox/context isolation preserved, scoped preload API present, maximize IPC returned the same state as BrowserWindow, native JSON backup downloaded, custom close awaited persistence, saved note survived a process restart, Canvas opened the same note. Xvfb has no window manager; actual OS maximize/drag/snap behavior is not certified by this check.
- Windows2.1.0 full Electron x64 NSIS package built successfully;7-Zip archive test passed and packaged ASAR contains main.cjs, preload.cjs and native web assets. Windows installer remains unsigned; Windows10/11 install/upgrade/uninstall/window-management tests still need a real target.
- Android 2.1.0, versionCode 3, package com.kcstudio.vellum, API23 minimum/API35 target: Gradle assembleDebug passed. Re-signed the final aligned APK with the original development preview key so its certificate SHA-256 matches the supplied2.0.1 APK. apksigner validation passed. This is not a production signing key or a physical-device test. Future independently rebuilt development APKs may use a different key.
- Android system/cutout/IME insets are implemented in the native Activity and compiled. Actual battery/status-bar placement, gesture navigation, keyboard transitions and OEM/WebView behavior remain unverified on physical Android.
- Source archive excludes installer binaries and signing keys. public/downloads contains local-preview metadata; deployment/releases.json contains external links for a release named v2.1.0-preview.1. Those external URLs will work only after the owner uploads the matching artifacts.

### Final 2.1.0 artifact integrity

- `Vellum-2.1.0-Windows-x64-Setup.exe` — **105,354,492 bytes**; SHA-256 `4750e269f883176107a20b484bf284228a97dc357e59e8ea3b5314b8d0aed593`.
- `Vellum-2.1.0-Android-preview.apk` — **5,562,431 bytes**; SHA-256 `96e1188a653c3896de3285dacc78edd46d80d4841d81ac76a024650ce197e0e6`.

## Same-version 2.1.0 polish refresh (supersedes the hashes above)

- Final production build/typecheck passed; **66 unit tests across 7 files** passed. Ten new checks cover palette count/ids, partial/title/body search/ranking, old Midnight migration, saved camera validation, initial positioning, folder provenance, safe Markdown schemes, backup mention remapping and export escaping.
- `test:polish` runs two real browser suites. Passed: Enter-only folder creation, one top search field, partial title/content results, keyboard sorting and mode/palette selection, 16 palette choices in a 4×4 grid, all 32 mode/palette combinations, phone grid bounds, long dropdown End-to-scroll, honest persistence-denial message, context-menu bounds/keyboard, slash commands replacing an empty text paragraph, stable-id mention navigation, valid DOCX/MD/HTML/JSON/TXT downloads and readable print-generated PDF.
- Passed actual Shift+mouse rectangle selection, visible multi-action bars, group movement persisting every selected position, connection-only deletion leaving notes intact, list multi-delete, folder-isolated canvases with saved cameras, expandable folder Trash and six responsive widths.
- Additional export checks opened the generated .docx as OOXML, confirmed a real Word table, and extracted actual note text from generated PDFs. Full sample PDF contains five pages with note/table/chart/graph content. Phone export controls were exercised too.
- Original notebook/browser/backup/editor/responsive, website interactions/guided demo, audio/404, gallery and direct/cross-origin motion suites passed. This retains the prior actual >7MiB save/reload and legacy migration checks.
- Linux Electron runtime test passed with the exact current native web payload: upper custom titlebar visible, duplicate toolbar brand hidden, no native menu, secure scoped preload/sandbox, interaction/event audio synthesis events, real native JSON and Word downloads, save-on-close and process-restart persistence, Notes/Canvas toggle. Xvfb has no window manager; physical Windows maximize/snap/drag/install/update remains unverified.
- Fresh same-version Windows x64 NSIS installer built and 7-Zip archive verified. Fresh Android 2.1.0/versionCode 3 APK compiled; apksigner v1/v2/v3 verification passed with preview certificate SHA-256 33dc859a5e4cb6c0285538ecd367dcb1b756b0a5fcfbea506e5a38f1b66be4bc, matching earlier supplied previews.
- Windows is unsigned and Android development-signed. No physical-target installation, same-version update, Android share/print/insets or loudspeaker tests were performed. Backups and target testing are still required. No release assets have been uploaded by this work.

### Refreshed artifact integrity

- `Vellum-2.1.0-Windows-x64-Setup.exe` — **105,450,005 bytes**, SHA-256 `2301590e6f3bb752ce53ab6068b31bee3cb34b081c49b18f97081ec9e0cf9a0a`.
- `Vellum-2.1.0-Android-preview.apk` — **5,652,626 bytes**, SHA-256 `a96b907e07219744b37302b9b8d9eb739f35a57806ff8686ee3fabbaea47baa4`.

## Latest same-version 2.1.0 corrections (supersedes earlier artifact hashes)

- TypeScript/Vite production build passed. **74 tests / 8 files passed**, including long-chain/cyclic/disconnected directed layouts, finite legacy extents, fan-in/fan-out and delta history that retains later note text.
- Real browser arrangement suite passed: in-list dynamic folder control; persisted keyboard/pointer pane widths; due-date ordering; pointer folder/note reorder; beside-Tags picker; selected group → target and source → selected group in the dragged direction (including target-handle start); exactly two directed layouts; left-opening submenu bounds; movement/layout undo/redo; no phantom selected connection; permanent folder purge retaining notes. Submenu pointer-travel closure was caught and corrected; repeat checks passed.
- Export appearance suite passed in white-paper and Dark-theme modes: HTML contains actual embedded chart/graph PNGs; DOCX archive contains embedded media; printable PDF has rendered graphics and the correct white/dark background. No physical-printer claim.
- Notebook suite passed including actual >7MiB persistence/migration; both polish suites passed including all 32 mode/palette combinations, actual Shift rectangle selection with **zero** unclicked edges, group movement, connection-only deletion, responsive panes and original typed editors.
- Website/browser/interaction/audio/gallery and direct/cross-origin motion regression suites passed. Four fresh website screenshots were captured from the real updated app. One audio progress check failed during concurrent resource-heavy packaging; isolated rerun passed with actual Ogg playback/progress. Linux Electron runtime passed on the final native payload, including no native menu, sandbox/context isolation/scoped IPC, close/save barrier and restart persistence.
- Windows full Electron x64 NSIS rebuilt, 7-Zip integrity passed. Android Gradle assembleDebug passed (168 tasks); final aligned APK signed with the original preview certificate; apksigner v1/v2/v3 verification passed. Exact packaged web assets are compared against native-web.
- Version is unchanged: **2.1.0**, Android versionCode **3**. Windows remains unsigned; Android development-signed. Physical Windows/Android installation/update, native OS printing/sharing, real window-manager behavior and device audio/insets are not certified. No remote push, release upload or deployment was performed.

### Final corrected artifacts

- `Vellum-2.1.0-Windows-x64-Setup.exe` — **105,499,649 bytes**, SHA-256 `9f4b7f743c9a417a08c6413e095f518b117e3cbc46937229dc05e772b383815c`.
- `Vellum-2.1.0-Android-preview.apk` — **5,202,066 bytes**, SHA-256 `b48bd6d0b67270fbca6ddbe9e9f1dc3018faf1a4bacd944954fff3e7db949d09`.

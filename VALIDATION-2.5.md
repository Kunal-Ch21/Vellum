# Vellum 2.5.0 · build 2026120504 validation

## Passed

- Production TypeScript/Vite build and **86 unit tests across 9 files**.
- Eight compressed-package unit cases: ZIP roundtrip with folders/config/graphics/edges, legacy text compatibility, unsafe paths, missing/bad manifests, malformed ZIP, unindexed content, mismatched identity and original-file links without embedded external files.
- `v25-app-test`: true full-viewport desktop/mobile note dialogs, replacing breadcrumb pane toggle, Clear selection text/Delete icon, constant Settings height across all tabs, saved volume and preview, actual ZIP download and folder/note merge, persistence after reload.
- `v25-site-test`: all four angled images load in desktop/mobile and Light/Dark, responsive bounds, four-view gallery, no `/app` showcase link, full locked demo toolbar/card actions and retained sample editor.
- `theme-demo-test`: live parent-theme sync, unchanged iframe/edited text, real themed screenshots, reset/reload/standalone behavior, private-config isolation and source/origin checks.
- Browser, Notebook, Polish/Extended, Next Notebook, Arrangement, History Views, Export Appearance, Folder Storage, Folder Without Cache, Update Validation, Gallery, Interaction, Motion, Embedded Preview Motion, Audio, Device Preview and Site Spacing regressions pass.
- Linux Electron: actual create/save/restart, secure preload/custom chrome, native export, save-on-close; actual chosen-folder JSON persistence, live-original edits and reconnect.
- Electron compressed `.vlm` launch: explicit choice, no silent replacement, decoded notes written into the already-chosen `Vellum.workspace.json` on disk.
- Windows x64 Electron/NSIS installer build; archive integrity test; packaged 2.5.0 version/native bridges match source. It bundles Chromium/Electron, not WebView2.
- Android offline Gradle/JDK21 build, package versionName 2.5.0 / versionCode 2026120504, minSdk23 / targetSdk35. v1/v2/v3 signatures verify using the retained preview certificate.

Some tests were updated for the intentional four-view gallery, visible-but-locked demo controls, ZIP exports and primary JSON filename. They still exercise the actual UI/file paths rather than suppressing failures. Theme/motion checks also pass in an embedded preview.

## Exact artifacts

| Artifact | Bytes | SHA-256 |
| --- | ---: | --- |
| Vellum-2.5.0-Windows-x64-Setup.exe | 105601773 | `17e360c2a8818f5ff837130168ebff20b1f109bd07ecd0a9e4b5cb7497fd36c7` |
| Vellum-2.5.0-Android-preview.apk | 5230738 | `5cb29e5804a0b65cbeea62062e7fe74e93e09666b16045fdb9b4207d61e81dcb` |

Android preview certificate SHA-256: `33dc859a5e4cb6c0285538ecd367dcb1b756b0a5fcfbea506e5a38f1b66be4bc`.

## Not verified / limitations

No physical Windows or Android install/uninstall/upgrade, SmartScreen, Explorer association, Android provider/MIME/keyboard/system bars or live network updater install/restart was exercised. Linux Xvfb cannot verify a real Windows window manager. Windows is unsigned; Android is development-signed. Browser folder permissions vary; Android SAF writes may not be atomic. External file grants do not travel with packages. No remote source push, release upload or deployment was performed.

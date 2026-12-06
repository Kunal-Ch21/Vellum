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

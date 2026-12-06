> **Current 2.5.0 · build 2026120504:** true full-screen note readers/editors; stable-height Settings; adjustable, louder interaction audio; a single breadcrumb Hide/Show notes list toggle; compressed `.vlm` sharing/import packages separate from the primary `Vellum.workspace.json` folder file; visible angled Notes/Canvas screenshot collage and full, locked guided-demo controls. See [UPDATE-2.5.md](UPDATE-2.5.md) and [VALIDATION-2.5.md](VALIDATION-2.5.md). Earlier notes below are historical where superseded.

> **Latest same-version corrections:** bounded Canvas, directed Tree/Horizontal tree submenu, correct group arrow direction and edge selection, movement undo/redo, resizable desktop panes, due-date ordering, pointer drag feedback, permanent folder deletion and theme/white-paper exports retaining charts and images. Version remains **2.1.0**.

> **Same-version 2.1.0 refresh:** 16 palettes × Light/Dark; folder-specific canvases; slash commands and note mentions; multi-selection actions; partial-word search and sorting; PDF/Word/Markdown/text/HTML/JSON note exports; Settings sound controls and corrected menus. Version remains 2.1.0. See [UPDATE-2.1.md](UPDATE-2.1.md).

> **2.1.0 update:** the default workspace is now folders → notes → editor, with Canvas as an optional view. Includes custom desktop chrome, Android system/keyboard insets, folder/note organization, read/edit + formatted/raw modes and IndexedDB migration. See [UPDATE-2.1.md](UPDATE-2.1.md) for installation, shortcuts and deployment.

> **2.0.1 update:** see [CHANGELOG.md](CHANGELOG.md) for the guided playground, non-nesting iframe, animated identity, site-wide hover tiles, interactive website, and installer compression changes.

# Vellum — connected notes, tasks, and data

A showcase website and local-first visual notebook, based on **your uploaded `w5-1.zip`**, not the earlier Vellum editor implementation.

## Start

Requires **Node.js 22.12+** and npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000` for the website, `/app` for a private blank workspace, `/demo` for the isolated sample app, and `/404` for the custom error page. The preview binds to `0.0.0.0` and accepts the Arena preview host.

```bash
npm run typecheck
npm test
npm run build
npm start
```

`dist` is the static website output. `npm start` serves it with real HTTP 404 responses for unknown pages. No API keys or account are needed. The website and app fonts are bundled locally, with their OFL licenses.

## What is preserved

The uploaded app is the implementation baseline. Its canvas, task types, calculations, and backup format are retained:

- Free-position visual canvas; draggable/resizable task cards, directional connections, edge reconnection, pan/zoom/fit, return-to-origin and nearest-task controls.
- Status, priority, tags/colors, due dates, filters, text search with snippets, contextual task/tag/status/connection menus.
- Fullscreen reading, editing, in-note Find and printing.
- All seven content block types: Markdown text, headings, highlighted code, image groups, typed tables, charts, and function graphs. Block reorder/delete, image crop/layout/captions, and original data editing controls remain.
- Spreadsheet formulas, cell selection, column types, variables and sliders; all ten chart kinds: bar, horizontal bar, line, area, step, scatter, pie, donut, radar, radial.
- Graph functions, points from tables, variables, derivatives/second derivatives and derivative orders, key points, shaded integrals, graph sizing and view controls.
- Light/Dark with 16 named palettes, backgrounds/cropping, custom shortcuts, .vlm backup download, merge/replace import with validation, Trash selection/restore/permanent removal, undo feedback.
- Automatic migration of legacy `kanban:v6` board and `kanban:cfg:v2` config from localStorage into IndexedDB, with v6 JSON import/export compatibility.

No original product feature was intentionally removed. The hosting-only TanStack Start/Lovable server scaffolding was replaced with a static Vite + TanStack Router entry so the **same client app can be bundled offline** for Electron and Capacitor. This app did not use remote server functions for its workspace features. This is not the earlier Tiptap/VLM Vellum implementation; it does not claim that older, unrelated export set.

## Improvements

- New Vellum brand and product site: floating navigation, teal/copper palette, grid textures, interactive idea constellation, real screenshots, sample-app playground, feature information, FAQ, platform downloads/checksums and interactive custom 404. Supports light/dark website themes and reduced motion.
- The `/demo` sample board uses `vellum-demo:`-prefixed storage. It never seeds or replaces your `/app` board. Reset affects only sample board/config. Canvas screenshots are captured from this app, not AI mockups.
- Fixed stale store references that could lose rapid successive edits, initial canvas fitting interrupted during measurement, and card resize cleanup on canceled pointers. Added keyboard card resizing, modal focus containment/restoration and accessible dialog labeling.
- Storage failures now warn clearly rather than silently implying the board was saved. Important: browser localStorage still has finite capacity, especially for embedded images; export backups.
- Native Android backup exports use a share/save sheet. A local Capacitor plugin opens Android’s print service. Android back dismisses an app dialog or minimizes the app; backgrounding flushes pending saves.
- Desktop shell uses context isolation, sandboxed rendering, no Node integration, guarded external links, native backup Save dialogs and a stable loopback origin for persistence.

## Use your existing notes

1. In your existing Task Board installation/site, export a **JSON backup**.
2. In Vellum, use Upload board data and choose **Merge tasks** or **Replace tasks**.
3. Your settings remain unchanged; import validation reports repaired/invalid content.

Different domains and installed apps have separate browser storage. They cannot automatically read each other’s local data. Export before uninstalling, clearing storage, or changing installer signing keys. The demo is never your backup.

## Windows installer

On Windows with Node 22.12+:

```bash
npm ci
npm run dist:win
```

Output: `release/Vellum-2.5.0-Windows-x64-Setup.exe`. This is a per-user, 64-bit Windows NSIS installer with a location chooser and branded executable. The preview build is **unsigned**; SmartScreen may warn. Source includes a Linux-tested Electron shell, but an actual Windows install/uninstall/upgrade test is still required. The native updater now checks the repository release manifest; it is not active until assets and update.json are published. Installation still requires confirmation.

For local desktop development:

```bash
npm run build
npm run desktop
```

The shell serves bundled files at `127.0.0.1:45873` (not an external service). If another program occupies that port, Vellum explains the conflict instead of silently switching origins and appearing to lose the board. Electron is downloaded automatically on first launch if needed.

## Android APK

Install Android Studio/SDK 35, build-tools 35, **JDK 21**, and configure `ANDROID_HOME` (or an untracked `android/local.properties` with your SDK path).

```bash
npm ci
npm run android:sync
cd android
./gradlew assembleDebug
```

On Windows use `gradlew.bat assembleDebug`. Output: `android/app/build/outputs/apk/debug/app-debug.apk`. Android 6.0+ with an up-to-date System WebView is required; advanced browser features vary with WebView version.

The provided APK is an **installable development-signed preview**, not a Play Store production release. Enable installation from the chosen file source. It has not been tested on a physical Android device. For public production releases, create and privately retain your own Android release keystore, configure Gradle release signing, increment `versionCode`, and build `assembleRelease` or `bundleRelease`. Do not commit a keystore/password. A future build signed with a different key cannot update this preview in place: export a backup before uninstalling it.

## Download publishing and deployment

The source archive intentionally does **not duplicate the large EXE/APK binaries**. Download those separately or rebuild them. Put completed artifacts in their expected build-output paths, then run:

```bash
npm run publish:downloads
npm run build
```

This copies valid installer files to `public/downloads`, generates file sizes/SHA-256 metadata, and excludes incomplete outputs. The website verifies local download availability before displaying an active button. If you deploy source without installers, it keeps the guided playground and clearly says the missing platform build is unpublished.

For Vercel, import the repository with the Vite preset, build `npm run build`, output `dist`; `vercel.json` handles `/app`, `/demo`, and the static 404 page. Ensure the installer files are included in deployment, or upload them to your own release hosting and set the manifest `file` fields to their real HTTPS URLs. Do not invent release URLs. Git ignores binaries by default; publishing them is a separate deliberate step. Local workspace download buttons already serve the built files when available.

## Tests and screenshots

```bash
npx playwright install chromium
npm run build
npm start
# In another terminal:
npm run test:browser
npm run screenshots
npm run test:desktop
```

Browser tests default to port 3000; override `VELLUM_TEST_URL` if needed. Linux desktop tests require Xvfb (`xvfb-run -a npm run test:desktop`). See `VALIDATION.md` for exact tested boundaries. Screenshots are generated from the real `/demo` UI into `public/screenshots`; rebuild after regenerating them.

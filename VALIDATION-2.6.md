# Vellum 2.6.0 / build 2026120506 — validation

This revision supersedes build 2026120505. Public version remains 2.6.0.

## Passed

- Production TypeScript/Vite build and **102 unit tests across 11 files**.
- Twelve new directory/import unit tests cover readable complete-note serialization; root/named/empty folders; metadata-only index; physical placement; unsafe/reserved/duplicate filenames; rename/move/trash; malformed/future/duplicate-identity rejection; settings/order/edges; current-folder `.nlm` imports; repeated additive imports; separate top-level `.vlm` folders; empty packages; and legacy ZIP compatibility.
- `normal-files-test.mjs`: real browser File System Access operations using OPFS directory handles. Tests working `.nlm` files at root/in named folders, a four-file picker submission, duplicate identity/name handling, active-folder note placement, independent nonnested package folders, reload, actual `.nlm` download, external-write rejection, recovery-cache preservation and external-edit adoption. OPFS is a real browser handle API, not a physical OS folder picker test.
- `directory-adapter-test.cjs`: actual temporary filesystem scans/writes, atomic replacement, recovery-before-removal, conservative empty-folder cleanup, conflict refusal, path traversal and symlink rejection.
- `normal-files-native-test.mjs`: actual Linux Electron, lossless legacy migration with the original JSON retained byte-for-byte, settings/current-folder retention, root/named `.nlm` files, native `.nlm` launch argument association, additive collision remapping, metadata-only index, restart and outside edits/recovery preservation.
- `native-folder-test.mjs`: actual Linux Electron chosen-folder migration, individual `.nlm` saves and live-original edit/remove/reconnect without copying the original.
- `association-test.mjs`: actual Linux Electron compressed `.vlm` launch/Import action creates a top-level collection with individual `.nlm` files. This does not verify Windows shell registration or Android file-provider dispatch on hardware.
- `folder-storage-test.mjs` and `folder-without-cache-test.mjs`: mock native tree bridge; stale/missing cache, reconnect and complete IndexedDB unavailability.
- Focused `v26-test.mjs` and `v26-data-menus-test.mjs` pass on the final build: menu scrolling/attachment/keyboard ownership, Settings search/shortcuts/appearance and refreshed Help.
- Browser, Notebook, Polish, Polish Extended and v25 app regressions pass with updated additive-import/native-export expectations: Notes/Canvas, live demo/site, responsive layouts, keyboard/drag/menu actions, tables/formulas/graphs, >7 MiB content, selection/delete/Trash, exports, themes and persistence. Updater input-validation test passes for the newer/current internal revision. One broad browser run hit a timing-sensitive iframe Close-button viewport failure; an unchanged repeat passed.
- Windows x64 NSIS compiler succeeds, including generated uninstaller. 7-Zip reports **Everything is Ok** for the final EXE. Its extracted app-64.7z contains the exact verified production `app.asar`; desktop bridge modules and all packaged asset JS/CSS match source/native-web. Setup and progress were visually rendered under Wine; actual setup screenshot is in `docs/installer-2.6.png`.
- Android `assembleDebug` succeeds with JDK 21 / SDK 35. All production JS/CSS files match packaged APK assets. Verified v1/v2/v3 signatures, application ID `com.kcstudio.vellum`, versionName `2.6.0`, versionCode `2026120506`, min SDK 23 / target SDK 35. APK was re-signed with the retained preview certificate, SHA-256 `33dc859a5e4cb6c0285538ecd367dcb1b756b0a5fcfbea506e5a38f1b66be4bc`.
- SHA-256 and byte sizes in local/hosted release manifests are regenerated from the final EXE/APK. Public source manifest uses intended GitHub-hosted URLs; the local dist preview deliberately uses local download paths.

## Explicit limits

No physical Windows or Android install/upgrade, Android SAF provider/OEM keyboard/system-bar behavior, Windows shell association, or live updater download/install/restart was tested. The Wine install-flow attempt stopped at the existing process-detection path; it is **not** counted as a completed install or upgrade. The custom finish page compiles but was not reached in that attempted install.

Windows remains unsigned; Android remains development-signed. Android SAF cannot guarantee atomic replacement across arbitrary providers. Browser handles require a supporting browser/permission grant. Folder saving is conflict-checked but not a multi-process or whole-workspace transaction. An interrupted rename can require recovery of duplicate identities. Keep an independent backup before upgrading and avoid simultaneous writers.

No remote push, release upload, deployment or publication has been performed.

## Reproduction

Use Node >=22.12.0. Commands containing TypeScript fixture imports use Node 22's strip-types flag:

```bash
npm ci
npm run build
npm test
npm run native:prepare
node scripts/directory-adapter-test.cjs
# Start npm start separately; set VELLUM_TEST_URL to its URL/port.
node --experimental-strip-types scripts/normal-files-test.mjs
node --experimental-strip-types scripts/v26-test.mjs
node --experimental-strip-types scripts/v26-data-menus-test.mjs
# On Linux, desktop tests require an X display (or xvfb-run -a):
node --experimental-strip-types scripts/normal-files-native-test.mjs
node --experimental-strip-types scripts/native-folder-test.mjs
node --experimental-strip-types scripts/association-test.mjs
```

`npm run dist:win` builds the installer. `npm run android:sync` and the Android Gradle wrapper build the APK; a locally generated debug certificate is not necessarily the retained distribution certificate. Signing keys are deliberately absent from the source/archive.

# Vellum 1.0.0 validation

Target: public **1.0.0**, internal build **2026120507**.

## Passed for this revision

- Standalone TypeScript check and production Vite build.
- **105 unit tests / 12 files**, including full Help/function coverage, actual customized shortcuts, uniqueness/once-per-document welcome selection, and parsing the guide's minimal `.nlm` JSON through the real native-note parser.
- `scripts/stable-release-test.mjs`: metadata editing and persisted JSON; due date absent from Read; text block borders and computed `resize:none`; new icon/no eyebrow; Edit/Raw persistence across notes and reload; wide right-sidebar layout and narrow-screen overflow checks; Settings search/content geometry; real pointer hover highlight; unfiltered Help Markdown download with no note content; welcome changes on reload.
- Focused menu/settings tests (`v26-test`, `v26-data-menus-test`): pointer/keyboard scrolling and selection, nested tag menu, table menus/formula suggestions, bounded palettes, custom shortcuts, Settings search.
- Broad `browser`, `notebook`, `polish`, `polish-extended`, and `v25-app` browser regressions: folders, Trash, read/edit, raw/formatted, canvases, multi-selection, graphs/tables, printing and document exports, theme/mode combinations and responsive layouts.
- Real browser directory API (`normal-files-test`): actual normal files/folders, root notes, additive multiple import, nonnested package collections, collisions, reload, external edits and native single-note export.
- Real Linux Electron (`normal-files-native-test`, `native-folder-test`, `association-test`): migration to real `.nlm` files, root/named folders, original-file links, OS launch argument imports, restart/external edit adoption and preserved recovery cache. Windows shell registration itself is not exercised by this Linux test.
- Filesystem adapter: atomic desktop replacement, recovery, conflicts, traversal/symlink rejection, conservative cleanup.
- Folder-cache failure tests pass with mocked adapters (not physical hardware).
- Windows updater mocked IPC/network validation: trusted sender, repository-only release URLs, stable-only discovery, newer/current internal revisions, size/hash validation. A public version reduction does not block discovery because build is compared.
- Windows NSIS package compilation and 7-Zip integrity check. Final installer contains the separate `.nlm` icon. Embedded `app.asar` exactly matches unpacked output; packaged public version/build/native modules/all production JS/CSS match current source/build.
- Android Gradle build with versionName **1.0.0**, versionCode **2026120507**, min SDK 23 and target SDK 35. All production JS/CSS match the APK assets. Compiled manifest contains the distinct `.nlm` activity alias targeting MainActivity; icon resource is packaged.
- Final Android APK signature verification: v1/v2/v3, retained certificate SHA-256 `33dc859a5e4cb6c0285538ecd367dcb1b756b0a5fcfbea506e5a38f1b66be4bc`.

The old data-menu test required scoping its Add tag locator to the foreground dialog because the new inline properties add another legitimate Add tag button. After updating the selector, it passes. An association test first launched without X11, then passed with xvfb; this was a test-launch setup error, not an app failure.

## Not verified / delivery limits

- No physical Windows or Android installation/upgrade, SAF provider/device association test, or live download/install/restart updater cycle.
- The custom Windows installer setup/progress was visually exercised under Wine for the preceding build, but that install stopped at existing-process detection. This revision compiles the same custom pages with updated 1.0 branding; do not infer completed install, upgrade or finish-page runtime validation from that.
- Windows is unsigned; Android uses a development key. Stable naming does not remove SmartScreen or Android sideload prompts. Keep the same Android signing key for updates.
- Android MIME association and document icons depend on the file manager/provider. The compiled intent routes are checked, not physical tap-to-open behavior.
- Android SAF replacement is not guaranteed atomic. Multi-file workspace saves are per-file, not one cross-file transaction. Avoid simultaneous external writers; back up first.
- Local-storage UI preferences require browser/WebView storage availability. Their persistence is best-effort when storage is denied. A new WebView document advances the welcome; merely foregrounding an already-open process does not.
- No Git push, release upload or website deployment was performed. Hosted asset URLs will work only after the matching stable release is published.

## Final binary checksums

| File | SHA-256 |
|---|---|
| Vellum-1.0.0-Windows-x64-Setup.exe | `fecdd6d1a7af1c7d943ce69e55cdcf95d300ac892d37de92fee3ad21982f047d` |
| Vellum-1.0.0-Android.apk | `1cb425b82d546b02ef7fce501ce47dc4e0b66e2bdcf4dd3578a5a1d7cb4d4593` |

`public/downloads/update.json` and `SHA256SUMS.txt` describe these exact files. Source ZIP and Git bundle hashes are in the external delivery document (avoiding self-referential archive hashes).

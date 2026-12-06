# Vellum 2.5.0

**Internal build / Android versionCode: 2026120504.** Built from the original uploaded `w5-1.zip` lineage. This is a new version, replacing the earlier 2.1.0 preview. Export a backup before upgrading.

## What changed

- Expand opens a genuine full-viewport reader/editor. Wide editors separate the content column from the properties sidebar. Read/Edit, Formatted/Raw and keyboard access remain.
- **Clear selection** remains text. The selected-items Delete action alone is an icon, with a meaningful accessible name and tooltip.
- A single **Hide notes list / Show notes list** button stays beside the folder → filename breadcrumb. It replaces itself rather than appearing in a different pane. The empty editor also offers recovery navigation.
- Settings uses a stable 720px panel, limited by the viewport, rather than growing/shrinking with each tab. Content scrolls inside.
- Interaction audio defaults to 75% master volume with increased synthesis gain. Settings → Theme includes a volume slider and preview. Mute, music controls and no-autoplay behavior remain independent.

## Primary storage is not a .vlm package

The user-chosen folder contains **Vellum.workspace.json**, the working primary data file. It is plain JSON, not a ZIP or a sharing package. Saves update that file; the local database is a recovery cache, not a second primary. Existing `Vellum.vlm` **plain-JSON** primary files from older versions are read if the new primary is absent. The next save creates the new primary without deleting the old file.

- Normal recovery copy: `Vellum.workspace.json.bak`.
- Safe folder-switch preservation: `Vellum-before-switch-<timestamp>.workspace.json`.
- Choosing an existing destination opens its workspace; it does not silently overwrite it with the cache. A missing destination/permission triggers reconnect with recovery data retained.
- Windows uses a temporary file/rename. Android document providers and browser directory grants have different durability guarantees; keep independent backups. Access is user-granted, not unrestricted.

### .vlm means compressed sharing, download and import

Export/download produces a standard ZIP-compressed `.vlm` containing a manifest and indexed note records under named folder paths. It preserves the same note data, rich blocks, flat folders, graph/chart definitions, connections and configuration. Individual notes/selection exports include only their relevant records.

Open/import decodes the package and imports **notes and folders into the currently open workspace**. They appear in its normal folders/list/Canvas, not as an opaque package note. **Merge notes** adds content; **Replace notes** deliberately replaces the current note data after the explicit choice. Current settings are preserved by the established import policy. Legacy JSON backups and older plain-JSON `.vlm` exports still import.

Original linked files (including large ZIPs) are **not copied into a package**. Links remain permission identifiers and may need reconnecting on another device. No arbitrary archive paths are extracted to the filesystem. Imports validate the manifest/index and note data and reject unsafe paths, unsupported/unindexed entries and malformed packages. Sharing limits: 64 MiB compressed, 128 MiB total uncompressed, 32 MiB per entry and 10,000 entries. Export reports an error rather than producing a package beyond these limits.

The primary JSON is not intended to be opened through the `.vlm` file association. Desktop association opens an explicit Merge/Replace prompt and imports the binary package into the current workspace. Android MIME association still depends on the external file manager/provider.

## Website and guided demo

Four visibly separate, angled screenshots show Notes/folders, Canvas, rich details/tables and graphs. Captures come from the real Forest-themed app at 1440×900 and 390×844, not mockups. Desktop/Mobile and Light/Dark apply across the collage and enlarged four-view gallery.

The separate complete-app/other-tab showcase link is removed. The guided playground retains moving/connecting cards, reading notes, editing the welcome sample and reset. Full toolbar/card feature controls remain visible but locked with **Download the app to use this feature** tooltips. Private workspace data remains separate. The underlying `/app` route remains necessary for the installed app; it is no longer offered as a website demo alternative.

## Installers and publication

- Windows: `Vellum-2.5.0-Windows-x64-Setup.exe` — self-contained Electron NSIS installer, no WebView2 requirement; **unsigned** (SmartScreen may warn).
- Android: `Vellum-2.5.0-Android-preview.apk` — retained development-preview signing certificate, **not** Play Store production signing. Android uses the system WebView through Capacitor; it is not an Electron runtime.
- Neither binary has been installed/tested on a physical Windows/Android device here. Linux Electron and actual filesystem tests pass; Android compiles and its APK signature/version are verified. Live updater install/restart remains unverified.

### Publish deliberately

No remote push, deployment or release upload was performed. The intended release URLs are not evidence of published files.

1. Create the GitHub release **v2.5.0-preview.1** at `https://github.com/Kunal-Ch21/Vellum/releases`.
2. Upload the exact EXE/APK above plus `public/downloads/update.json` and `SHA256SUMS.txt` from this delivery. The manifest already contains their actual hashes/sizes. Do not commit the EXE/APK into Git.
3. After those files are live, copy the release-hosted website manifest and commit it:

```bash
cp deployment/releases.json public/downloads/releases.json
git add public/downloads/releases.json
git commit -m "Use published Vellum 2.5.0 release downloads"
git push -u origin main
```

4. Let the existing Vercel project rebuild (`npm run build`, output `dist`). Confirm the download URLs and update manifest resolve before announcing the release.
5. Test install/uninstall/upgrade, file association, original-file grants/reconnect, Android directory/keyboard/system-bar behavior and updater confirmation on real devices.

The local delivery manifest serves the supplied artifacts in the workspace preview. The source-only ZIP does not duplicate EXE/APK files. A SHA-256 from a release manifest is an integrity check, not independent publisher authentication. Retain your production signing keys privately.

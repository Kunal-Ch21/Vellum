> Historical 2.1.0 behavior. Superseded by [UPDATE-2.5.md](UPDATE-2.5.md), especially the primary workspace filename and compressed .vlm format.

# Vellum 2.1.0 — current replacement build

Visible app version: **2.1.0**. Internal revision and Android versionCode: **2026120502**. This replaces the previous 2.1.0 artifacts; it is not a new public version.

**Export a workspace backup before installing.** Windows is unsigned. Android is signed with the retained development-preview certificate, not a production Play Store key. Neither installer has been tested on a physical target device in this environment.

## Notes and editing

- The default workspace is folders → notes list → editor. Folders remain flat. Each folder's Canvas shows the same notes as its list.
- Type `/` at the start of a paragraph/line to see inline, searchable block suggestions below the field. Escape or dismiss suggestions to retain literal `/`. No forced modal or visible Add block button. Hover/focus insertion controls remain available.
- Ctrl+Space opens formatting autocomplete in text and text table cells: bold, italic, code, hyperlink and original-file linking. Note mentions remain available with `@`.
- The metadata control opens the full note editor for title/status/tags/priority/due date. Full-screen note dialogs preserve typed block editing, formatted/raw and read/edit modes. Export still offers PDF; the separate Print note menu action is removed.
- Notes toolbar Delete sits beside selection clearing. Trash permanent-note deletion asks for confirmation. Folder deletion/restore behavior remains recoverable.
- Drag notes to reorder or drop them onto folders to move them. Reordering while using another sort switches to Manual. Folder moves do not require Manual sort. Dedicated handles support touch/pointer dragging; reduced-motion preferences are respected.
- Hide notes list hides both folders and list when folders are showing, or just the list if folders were already hidden. A visible show-list control restores navigation.
- Text blocks have subtle short separators; table cell borders are visible. Find and Tags controls are constrained to the viewport.

## Primary workspace folder

Choose a destination from the reminder or Settings → Info & Update → Notes folder. The chosen folder's **Vellum.vlm** is the primary workspace file, not a backup mirror. Local app storage remains a recovery cache and retains edits if a folder becomes unavailable.

- Empty destination: current notes/configuration migrate into Vellum.vlm.
- Existing workspace: it is opened, not overwritten by the previous cache. If current notes exist, a dated **Vellum-before-switch-*.vlm** is first written into the destination to preserve the workspace being left.
- Folder missing/permission revoked: a reconnect prompt appears, edits remain in recovery storage, and writes are not falsely reported as completed to the missing folder.
- Normal saves retain a **Vellum.vlm.bak**. Desktop uses a temporary file and rename. Browser writable streams and Android document providers have different durability guarantees: Android providers may not support atomic replacement. Keep independent backups.
- Desktop uses the system folder picker; compatible Chromium browsers use the granted File System Access directory; Android uses its system Storage Access Framework. These are user-granted folders, **not unrestricted filesystem access**. Some Android locations/providers do not permit directory selection.
- If permission is lost, restore the original folder before choosing it again. A browser without the folder-picker API should use the desktop app. Do not clear site/app data while relying on unconnected recovery notes.

The old storage bar and quota explanation are no longer part of Settings or Help. No unlimited-storage claim is made.

## Linked original files

Ctrl+Space → Link original file opens the system picker and stores a permission/link identifier. It does not embed or duplicate large ZIPs or other originals into a note/workspace. Text and supported raster images have a bounded preview (4 MiB); unsupported or larger content opens through the operating system where available. Active content is not executed as a preview.

The preview header offers the original-file Files/Explorer action. Windows reveals the original in Explorer; Android opens a permitted document with an appropriate app. Browsers cannot reveal arbitrary filesystem locations. If an original moves or access is lost, click its note link and use **Reconnect original file** to grant its new location without changing the link ID.

File permissions do not transfer to another machine with an exported workspace. Reconnect originals there. Linked content is not packaged into exports automatically.

## Canvas and graph

- Bounded Canvas, directed source→target connections, group connection expansion, per-folder cameras and movement history remain.
- Layout offers **Tree · top to bottom**, **Horizontal tree**, and **Radial**. Radial places descendants around their parent according to connection source sides and avoids occupied rectangles.
- With a selection, only selected notes are arranged, keeping their original combined bounding-box center. Without a selection, layout applies to visible Canvas notes. Layout and movement remain undoable. Note content/metadata/status/delete/restore history also remains available when switching views.
- Graph Size is a compact dropdown beside Hide grid. Lock graph disables graph pan, wheel/pinch/zoom and framing interactions; the preference is stored with the graph block.

## Settings and branding

Left tabs: **All**, **Theme**, **Keyboard shortcuts**, **Info & Update**. Theme contains Light/Dark, 16 named palettes with four-quarter swatches, status colors and sounds. Reading width and reduced-motion settings are available. The in-app logo follows theme; installed application/.vlm icons stay stable.

## .vlm files

The UI uses `.vlm` for workspace and original-data selection exports. Full workspace files retain folders/connections/configuration. A selection export includes only the selected notes and a valid import envelope, not unrelated workspace content. Legacy v6 JSON imports remain compatible.

Desktop associates `.vlm` and prompts Merge notes / Replace workspace when opened, rather than silently replacing current work. Android registers its workspace MIME intent; actual file-manager association depends on the provider/MIME handling and still needs device verification.

## Native updates — publication required

Settings supports Auto Update (automatic startup **checks**) and a manual check/download/verify/install path. Installer execution always requires confirmation. Windows saves before launching the installer; Android requires unknown-source permission as applicable and the system package installer, then the app can be reopened.

The update source is **Kunal-Ch21/Vellum** releases. `update.json` carries public version, internal build and per-platform URL/size/SHA-256. Only repository-release HTTPS asset URLs and validated manifest fields are accepted. These checks protect integrity; **a hash from a release manifest is not an independent publisher signature**. Windows remains unsigned.

No assets have been uploaded or pushed by this delivery. The live network upgrade/install/restart loop has not been exercised. Before publication the app may honestly report that no update manifest is published. Existing older binaries without the updater require a manual installation first.

### Publish this replacement

1. Replace the assets in the existing **v2.1.0-preview.1** release at `https://github.com/Kunal-Ch21/Vellum/releases/tag/v2.1.0-preview.1`.
2. Upload these three exact files: `Vellum-2.1.0-Windows-x64-Setup.exe`, `Vellum-2.1.0-Android-preview.apk`, and `public/downloads/update.json`. Upload `SHA256SUMS.txt` too if desired. Do not commit the EXE/APK into Git.
3. Before the source push, copy `deployment/releases.json` over `public/downloads/releases.json` so the website links to the actual release assets. The shipped local manifest serves the supplied local files in the workspace preview.
4. Commit and push the source. Let the existing Vercel project rebuild with `npm run build`, output `dist`. Hard-refresh after deployment.
5. Validate install/uninstall/upgrade, Windows Explorer association, Android SAF/revoked permissions, keyboard/system bars, and update confirmation on real devices.

For subsequent same-version builds, increase the internal BUILD values, Android versionCode and matching update manifest build together. Rebuild and recompute artifact hashes before replacing release files. Never publish placeholder hashes.

## Git Bash — bundle and push

From the directory containing the downloaded bundle:

```bash
cd /c/Users/Kunal/Documents/Notes/3-sem/Test
git clone -b main ./Vellum-v2.1.0.git.bundle Vellum
cd Vellum
git remote set-url origin https://github.com/Kunal-Ch21/Vellum.git
cp deployment/releases.json public/downloads/releases.json
git config user.name "KUNAL CHERALA"
git config user.email "227319667+Kunal-Ch21@users.noreply.github.com"
git add public/downloads/releases.json
git commit -m "chore: point download buttons at replacement 2.1.0 release assets"
git push -u origin main
```

Use an unused clone folder name if `Vellum` already exists. If the remote has advanced, fetch and reconcile it rather than force-pushing. Release-asset upload is separate from this source push. No local app testing is required for these push steps.

## Validation summary

Production TypeScript/Vite build and 78 unit tests pass. Browser Notes/Canvas/website, responsive layouts, migration/recovery, exports, sound and interaction regressions pass. Real Linux Electron tests cover chosen-folder disk writes, original-file external edits/reconnection, launch-time .vlm import, persistence and scoped preload. Windows NSIS compiles and its embedded payload passes archive integrity testing. Android Gradle compiles; final APK signature verification passes with the retained certificate. See VALIDATION.md for scope and remaining target-device limitations.

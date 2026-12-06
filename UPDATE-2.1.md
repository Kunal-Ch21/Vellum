# Vellum 2.1.0 — install, organize, and publish

## Install the updated applications

- Windows: `Vellum-2.1.0-Windows-x64-Setup.exe` — real, self-contained Electron x64 NSIS installer. The default Windows title/menu bars are replaced with Vellum's own draggable controls. The installer is **unsigned**; review the publisher/source before deciding whether to run it.
- Android: `Vellum-2.1.0-Android-preview.apk` — real APK, application ID `com.kcstudio.vellum`, versionCode **3**. This supplied file uses the same **development** signing certificate as the supplied 2.0.1 preview. A future local/CI debug build may use a different key. Do not uninstall your current app without exporting notes first.

**Export a JSON backup before updating either app.** Install the new build rather than continuing to open the old installer. Physical Windows and Android upgrade/install tests have not been performed. Android system-bar and keyboard spacing is implemented and compiled, but must still be checked on an actual device.

No account or server is needed for your notes. Nothing has been deployed or pushed to your repository by this update.

## Your new default workspace

Desktop uses **Folders → Notes list → Reader/editor**. On a phone, use **Folders** and **← Notes** to move between panes. The Android hardware/system Back button returns from a note to its list before minimizing the app.

- Start a note with **+**. Select another note to open it in **Read** mode; choose **Edit** when you want to write.
- **Formatted** renders Markdown and the original structured blocks. **Raw** shows original text/code/source. While editing Raw, text, headings and code are editable; use Formatted for tables, charts, graphs and images so their structures and relationships are preserved.
- Use **note details** for the full metadata editor: status, priority, tags and due date. Expand opens the fullscreen reader; its Edit action opens the fullscreen original editor.
- Edits autosave. Wait for **Saved on this device** before leaving. A failed write shows a persistent warning; export a backup if storage is unavailable or full. Closing the desktop window normally waits for storage writes, but a force quit, process crash or power loss cannot provide the same guarantee.
- Choose **Canvas** at any time. This is a view of the same notes—not a second copy or a separate database. Original positions, sizes, connections, typed blocks and editors are retained. The view preference is saved.
- Right-click blank canvas space for new note at pointer, fit notes, origin, nearest note, notes layout and settings. Standard OS cursors and visible text carets are used in both themes.

## Move and delete

- Desktop: drag notes to reorder them; drag a note onto a folder to move it. Drag folders to reorder the folder list.
- Touch/keyboard alternative: use **••• → Move up / Move down / Move to folder**. Folder **•••** also offers Rename and Delete. Note **•••** includes Duplicate and metadata actions.
- Note actions and the separate Delete icon appear on hover or keyboard focus. They stay visible on touch/phone layouts.
- Deleting a note moves it to **Trash**, where it can be restored or permanently deleted. An immediate Undo action is also shown.
- Deleting a folder moves the folder to Trash but keeps its notes in **Unfiled**. Restoring the folder rehomes notes that have not been explicitly moved elsewhere. Deleting a folder does not silently delete all of its notes.

## Keyboard defaults

These commands are listed in Help and can be reassigned under **Settings → Keyboard shortcuts**. Notes-only commands apply in the notes workspace. Ctrl defaults also work with Cmd on macOS; OS-reserved shortcuts may need reassignment in a browser.

| Action                                    | Default                  |
| ----------------------------------------- | ------------------------ |
| New note in notes / task dialog in Canvas | Alt+N                    |
| New note in notes layout                  | Ctrl/Cmd+Shift+N         |
| Search notes list                         | Ctrl/Cmd+K               |
| Focus global search                       | / (outside a text field) |
| New folder                                | Alt+F                    |
| Read / edit selected note                 | Alt+E                    |
| Read formatted note                       | Alt+R                    |
| Formatted / raw                           | Alt+V                    |
| Move selected note to a folder            | Alt+M                    |
| Show / hide folder sidebar                | Alt+L                    |
| Expand selected note                      | Alt+Enter                |
| Switch Notes / Canvas                     | Alt+W                    |
| Flush pending saves                       | Ctrl/Cmd+S               |
| Open Settings                             | Alt+S                    |
| Open Trash                                | Alt+T                    |
| Download JSON backup                      | Alt+B                    |
| Cycle app theme                           | Alt+D                    |
| Print expanded reader                     | Ctrl/Cmd+P or Alt+P      |
| Clear filters                             | Alt+C                    |
| Help                                      | Shift+?                  |

Additional navigation: Up/Down selects notes outside text fields; Alt+Up/Down reorders the selected note; Delete moves it to Trash outside text fields/folder controls; Escape returns to the notes list. Context menus support Up/Down/Home/End, Enter and Escape. Original block-editor shortcuts and custom canvas resizing remain.

## Storage and migration

The real workspace now uses **IndexedDB**, not a board JSON string constrained by localStorage's small quota. Existing `kanban:v6` notes and `kanban:cfg:v2` settings migrate automatically on the same app origin/profile. The guided demo remains isolated and uses its own sample storage.

This is **not unlimited storage**. Browser/OS quota, free space, private browsing, disk errors and eviction rules still apply. If IndexedDB cannot open, the app warns and falls back to legacy local storage, which has its own smaller limit. The storage panel in Settings/Help shows:

- Serialized UTF-8 size of notes, folders and settings;
- Browser-estimated site usage, including database overhead and offline caches;
- Browser-reported origin quota, when available;
- A button to request protection from automatic storage eviction. The browser decides whether to grant it.

These numbers do not claim to measure all disk space on your device. Clearing app/site data or uninstalling can erase notes. Keep exported backups. v6 backups now also carry folder membership/order; old backups without those fields still import. Downgrading to old binaries after migration is not supported—export first.

## Publish the website and downloads

Source ZIP/Git bundle files deliberately do **not** duplicate the large installers. A source-only push cannot upload installer assets. Use these exact steps:

1. In `Kunal-Ch21/Vellum`, create a **GitHub Release** with tag **`v2.1.0-preview.1`** targeting the branch containing this update. Mark it as a pre-release.
2. Upload the **EXE and APK themselves**, with the exact filenames above. Do not upload installer ZIPs or commit the EXE into normal Git; it exceeds GitHub's regular file-size limit.
3. Copy the supplied **`deployment/releases.json`** over **`public/downloads/releases.json`** before publishing the source. The separately provided download `releases.json` contains the same external links and current byte sizes/SHA-256 hashes.
4. Commit/push the updated source and manifest. Let Vercel redeploy, then hard-refresh the website. Vercel should use the existing Vite configuration (`npm run build`, output `dist`).

The tracked `public/downloads/releases.json` is for the local preview, where installers actually exist. Its local paths will not work on a source-only deployment. The external manifest is for the GitHub Release uploaded in step 1. Merely changing the manifest does not create or upload those assets.

The existing repository's Actions workflow can rebuild installer artifacts from this source, but debug APK signing keys are machine-dependent. Use an owner-controlled release keystore and Windows signing identity before a public production release. No signing secrets are in the source package.

# Vellum 2.6.0 — normal-files revision

Public version stays **2.6.0**. Internal revision is **2026120506**, replacing build 2026120505.

## Normal files, not a single primary workspace blob

The selected storage directory now contains ordinary named folders and individual **uncompressed `.nlm` rich-note files**. Unfiled notes live directly at its root. Titles become readable filenames; unsafe Windows characters/reserved names are sanitized and duplicate names receive numeric suffixes. Renaming or moving notes/folders updates their on-disk locations.

Example:

```text
My notes/
  An unfiled idea.nlm
  Research/
    Reading notes.nlm
    Reading notes (2).nlm
  Empty folder/
  .vellum/
    workspace.json
    trash/
    recovery/
```

`.nlm` is indented UTF-8 JSON with a `vellum-note` envelope, schema version 1 and the complete task/block record: text, Markdown, code/language, tables/cells/formulas/variables, chart references, graph series/settings, embedded images, tags, timestamps, size/position and linked-original references. Linked originals remain external, not silently embedded. Code-language aliases/custom labels now survive normalization rather than being downgraded to plain text.

`.vellum/workspace.json` stores settings, folder identities, note order and canvas connections/indexes, **not note bodies**. Trash uses individual `.nlm` files under `.vellum/trash`. Recovery copies may retain older/deleted content; permanent deletion in the UI is not secure erasure of backups.

Existing legacy `Vellum.workspace.json` / plain-JSON `Vellum.vlm` workspaces migrate on opening when no normal-file workspace exists. The original file is retained unchanged. Migration retains current folder/view/palette/shortcut preferences. A differing local recovery cache is preserved in a dated `Vellum-before-switch-*.workspace.json` recovery file before the authoritative directory replaces it. Normal saves do not use a monolithic primary JSON file.

Desktop uses atomic per-file replacement; browsers use File System Access handles; Android uses SAF document trees with write verification. Overwrites/deletions are checked against the last read content and previous versions are copied before changes. Conflicting outside edits fail visibly instead of being silently overwritten. Empty-directory cleanup is never recursive. Desktop rejects traversal and symlink writes. These protections are not a multi-process transaction: avoid editing the same directory in multiple apps simultaneously, and keep an independent backup. SAF has no portable atomic replace primitive.

## Direct additive imports

- Select **multiple `.nlm` and `.vlm` files** in one picker.
- A standalone `.nlm` is added to the currently selected in-app folder. All notes / Unfiled views put it at the storage root.
- **Each `.vlm` import creates one separate top-level folder**, named after the package, regardless of the active folder. Source folders are flattened into that collection; no nested folder is created. Repeated names receive suffixes.
- Imports never replace existing notes/settings. Colliding note identities and internal note links are remapped. The Merge / Replace / Backup-first menu is removed.
- A single native note export uses `.nlm`; multi-note and full exports use compressed `.vlm`. New version-2 packages contain individual `.nlm` entries. Legacy version-1 `.vnote.json` ZIP packages and plain-JSON backups remain importable.
- `.nlm` and `.vlm` associations are registered by the Windows installer. Opening a file asks for one additive Import action, not a replacement mode. Android declares both native MIME types; availability depends on the storage provider.

Safety bounds: 64 MiB per import package, 32 MiB per note/index record, 128 MiB total decoded directory/package data, and 10,000 indexed records including the index. Oversized writes fail without truncating originals; app recovery remains available. Empty packages import as empty top-level folders.

## A custom Windows installer, not a repainted stock welcome

`desktop/installer/branding.nsh` now authors its own **nsDialogs setup and finish pages**: dark forest canvas, typographic hierarchy, custom app-location form/Browse callback, explicit data-retention copy and a custom launch option. The progress page is dark-themed. The stock welcome, directory-selection and finish layouts are not used for setup; the scope selector is skipped while retaining existing per-user/per-machine installations. Electron-builder still owns extraction, elevation, upgrades, associations, shortcuts and uninstall behavior.

Actual setup capture from the generated EXE under Wine: [installer screenshot](docs/installer-2.6.png). Full installation/upgrade on Windows remains unverified; Wine's process-detection path did not complete an install here.

Design research: [NSIS nsDialogs documentation](https://nsis.sourceforge.io/Docs/nsDialogs/Readme.html), [Modern UI page/callback documentation](https://nsis.sourceforge.io/Docs/Modern%20UI%202/Readme.html), and the installed electron-builder NSIS templates. No third-party skinning runtime or external installer download is needed.

## Earlier 2.6 improvements retained

Keyboard-driven dropdowns reveal their active options without scrolling the page. Menus are anchored, viewport-bounded and dismiss when their trigger leaves view; nested tag/formula menus scroll internally. Ctrl+Space navigation stays inside formatting rather than moving between notes. Settings has cross-section search, direct shortcut recording/editing, one aligned appearance switch and the separate 16-palette grid. Help reflects the new files/import behavior. The fullscreen Notes/Canvas layouts, original-file links, exports, audio and website/demo behavior remain.

## Distribution

Windows is an unsigned Electron preview. Android is a development-signed Capacitor/system-WebView preview, versionName 2.6.0 / versionCode 2026120506, signed with the retained preview certificate. No signing key is included in source. Nothing has been pushed, uploaded or deployed; the intended release asset URLs are prepared in the manifests.

# Vellum 2.6.0

Visible version **2.6.0** · internal build / Android versionCode **2026120505**.

## Dropdown and keyboard fixes

- Up/Down scrolls common dropdown options into view one item at a time. Home/End selects the first/last active option; PageUp/PageDown moves farther; Enter/Space commits; Escape closes and returns focus. A highlighted option is not applied until selection.
- Options scroll only their own container. They no longer use page-level scrollIntoView, which could move the surrounding editor or Settings panel.
- Common selects, topbar filters, tag/column menus, formula suggestions and the four-column palette grid use bounded, body-portaled anchored placement. Menus follow their control while scrolling/resizing, flip upward when needed, and remain inside the viewport. When the control leaves its visible scroll area, the menu closes rather than floating outside. Scrolling the menu itself does not relocate it.
- Ctrl+Space/Cmd+Space formatting arrows, Home/End, Enter and Escape remain inside the formatting menu. Global Notes/Canvas handlers yield to open lists/menus and already-handled keyboard events, preventing accidental note changes/deletion. Inline slash/note-mention suggestions also reveal their active option internally.

## Settings

- Removed the Light/Dark Mode dropdown and redundant mode icon. Theme has one accessible **Dark mode** switch with aligned sun/moon and thumb positions; the separate sixteen-palette Color theme picker remains.
- The Keyboard shortcuts tab directly displays the binding rows. Enable/disable, record a combination, clear a binding, restore defaults and **Save shortcuts** without opening a nested dialog. Conflicting combinations are reassigned as before. Escape cancels recording. Draft changes require Save shortcuts.
- **Search settings** searches across sections (not only the active tab), including shortcut action names/bindings. Clear search or select a section to return; unmatched searches show a message. Search/section changes reset content to the top. The Settings panel stays the same height across tabs and uses a viewport cap/internal scrolling.
- Mobile shortcut rows wrap/stack so both action labels and bindings remain readable. Existing volume, status/tag colors, reading comfort, folder and update settings remain available.

## Help

Updated the old column-board wording to the current default folders → notes list → editor and same-data per-folder Canvas. Help now describes directed connections/layouts, selection/delete, literal slash suggestions, Ctrl+Space, original-file reconnect, primary Vellum.workspace.json versus compressed .vlm packages, Merge/Replace behavior, current Settings search/shortcuts/mode/audio controls and update publication. Formula documentation remains available.

## Unchanged storage guarantees

Vellum.workspace.json remains the chosen-folder primary; .vlm remains a compressed sharing/download/import package, not primary storage. Legacy plain-JSON imports/fallbacks remain. Original linked files are not silently embedded. Preserve an independent workspace backup before installing an update.

## Publication

Installers:
- `Vellum-2.6.0-Windows-x64-Setup.exe` — self-contained Electron, unsigned preview, no WebView2 requirement.
- `Vellum-2.6.0-Android-preview.apk` — retained development-preview certificate; Capacitor/system WebView, not a Play Store production signature.

No release upload, push or remote deployment was performed. Create **v2.6.0-preview.1** and upload the EXE, APK, **update.json**, and optionally SHA256SUMS.txt. The included public/deployment releases.json already uses the intended release-hosted URLs, with actual artifact sizes/hashes. No extra manifest-copy commit is required. The publication helper generates hosted URLs by default; use `node scripts/publish-downloads.mjs --local` only for a local preview (and restore deployment/releases.json before a source push).

The Git bundle includes fetched remote-main history as of this preparation, including the user's manifest fixes. Push normally; never force-push over new remote work. Production build and validation pass, but physical Windows/Android installation, provider/keyboard/association behavior and live updater install/restart have not been verified. Older 2.1.0 updaters require a manual upgrade due to their version restriction. 2.5.0+ accept version-number changes, provided release manifests/assets are published and signing permits the upgrade.

# Vellum 1.0.0 — stable

Public version **1.0.0**, internal build **2026120507**. This intentionally replaces the earlier 2.x development numbering. Future updates compare the increasing internal build, not just the public version. Release tag: `v1.0.0` (not a prerelease).

## Requested improvements

- Notes Edit mode exposes status, priority, due date and tags. Due dates are omitted from the Notes Read surface and its list previews; Edit still displays them. Rich native data is retained.
- Explicit borders around text blocks in both editing surfaces, matching other block cards. Native textarea diagonal resize grips removed.
- Replaced the Notes “Open note editor” action with a square-and-pen icon. Removed the eyebrow above the note title.
- Widened fullscreen create/edit content and moved desktop properties to a narrow far-right column with an outer margin. Inline Notes uses a similar sidebar when wide enough; narrower screens use wrapped/stacked properties without horizontal overflow. Android uses the same responsive implementation.
- Remembered Notes Read/Edit, Formatted/Raw, folder visibility and notes-list visibility across notes and app restarts. The full editor remembers its own raw/formatted choice. Explicit “Read note” actions still enter Read mode; creating a note enters Edit. Demo preferences use separate storage keys.
- Dropdown options visibly highlight on pointer hover as well as keyboard selection.
- Help footer downloads **Vellum-1.0.0-Guide.md**, including all Help sections regardless of current Help search, formatting, all calculation functions with details, configured shortcuts, printing, storage, imports and a validated native-note example. It does not include personal notes; configured keyboard shortcuts are included. Suitable as context for another AI, not a guarantee of that AI's output.
- Violet `.nlm` folded-page N icon, separate from the green `.vlm` icon. Windows installer includes the separate association icon; Android has a MIME-specific alias with the violet icon. Android file managers may ignore custom document icons or report generic MIME types; actual provider behavior needs device testing.
- Settings search and navigation no longer overlap content; responsive navigation wraps on narrow screens.
- Six welcome messages cycle once per document/app launch, not every render or note switch.
- Stable-only updater release discovery; public 1.0.0 and internal build 2026120507 on both native platforms. APK retains the previous development-signing certificate.

## Preserved functionality

Normal named directories and uncompressed individual `.nlm` rich-note JSON files remain primary storage. Unfiled notes live at the selected directory root. `.vellum` stores metadata, settings, ordering, connections, Trash and recovery; do not remove it when copying a complete workspace.

Multiple additive imports remain: `.nlm` targets the active folder; every `.vlm` becomes its own separate top-level collection, never nested. No Merge/Replace/Backup-first import menu. Existing legacy import/migration, code-language preservation, native original-file links and the authored dark Windows nsDialogs setup/finish design remain.

## Build and publishing

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run native:prepare
npx cap sync android
```

Use Node 22.12+ and JDK 21/Android SDK 35. The APK supplied here is development-signed; use the same retained certificate for an in-place update. Signing keys are intentionally not in Git or the source archive. Do not recreate a different key and assume upgrade compatibility.

The release metadata generator `node scripts/publish-downloads.mjs` **only prepares local files**, it does not publish. It expects the already-built Windows installer and signed APK. `--local` gives the test website local download URLs; default source manifests reference the intended GitHub `v1.0.0` release. Publish both assets and the matching `update.json` together, as a stable release. Do not force-push source.

Back up notes before an upgrade. Windows remains unsigned and Android development-signed; stable versioning is not a claim of production signing or physical-device certification. See [VALIDATION-1.0.md](VALIDATION-1.0.md) for exact checks and limitations. Older UPDATE/VALIDATION documents describe historical builds, not the current delivery.

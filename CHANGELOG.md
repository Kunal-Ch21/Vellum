# Vellum 2.6.0 · build 2026120505

- Common dropdown Up/Down, Home/End and PageUp/PageDown reveal the active option by scrolling only the menu, not surrounding notes/dialogs.
- Common selects, topbar filters, tag/column menus, formula suggestions and the palette grid share viewport-bounded anchored placement. They follow scroll/resize and close when their control leaves the visible scroll area; internal option scrolling does not move the menu away.
- Ctrl+Space formatting and inline completion own their arrow/selection keys. Global Notes/Canvas handlers yield to open menus and prevented events.
- Replaced the Light/Dark Mode dropdown and duplicate icon with one labeled, aligned appearance switch. Color palettes stay separate.
- Settings Keyboard shortcuts shows the editable bindings directly, including enable/record/clear/reset/save, not a button to open another dialog.
- Added cross-section Settings search, shortcut-action filtering, clear/no-results feedback and reset-to-top when changing section/search. Stable panel height and mobile stacked shortcut rows remain.
- Refreshed Help for default Notes/folders, same-data Canvas, directed/group layouts, literal slash and Ctrl+Space, primary JSON storage, compressed sharing/import, original links, sound volume, reading comfort and updates.
- Rebuilt EXE/APK and release manifests. Publication script defaults to release-hosted URLs; --local is explicit preview mode. Fetched and merged the existing remote main before preparing this bundle to preserve the user's published-manifest commits.
- Production build, 90 unit tests, focused 2.6 tests, app/site regressions, native Electron/filesystem and APK signature checks pass. Physical target installation and live updater install/restart remain unverified.

---

# Vellum 2.5.0 · build 2026120504

- Full-viewport note dialogs; wide-screen editor puts properties beside the content. Read/edit and formatted/raw remain available.
- Restored **Clear selection** text; only the selected-items **Delete** action becomes an icon. One persistent breadcrumb-adjacent Hide/Show notes list control replaces itself.
- Settings keeps the same height across its tabs, bounded on smaller screens. Louder interaction audio defaults to 75%; volume is adjustable independently of the existing sound/music toggles.
- `.vlm` is now a compressed ZIP import/export/sharing package with indexed note records, folders, connections and configuration. Import unpacks into the open workspace, with explicit Merge/Replace and legacy JSON compatibility. Original-file links remain links, not embedded originals.
- Chosen-folder primary storage is **Vellum.workspace.json**, with legacy plain-JSON Vellum.vlm read fallback and dated JSON recovery copies. Native association transport handles binary packages.
- Website shows a four-image angled Notes/Canvas/details/graphs collage, real mobile Canvas captures, Light/Dark and Desktop/Mobile selectors, and four-view gallery navigation.
- Removed the separate full-app showcase link. Guided demo shows locked full toolbar/card controls with download tooltips while retaining movement, connections and sample editing.
- Rebuilt Windows Electron installer and Android preview APK. 86 unit tests plus app, site, regression, Electron filesystem/package-association and updater-validation checks pass. See VALIDATION-2.5.md for limits.

---

# Website-theme screenshots and refreshed guided demo (2.1.0)

- Added actual Dark Forest captures alongside Light for desktop/mobile and the Canvas demo cover. The active website theme selects the images; no simulated darkening filter.
- Website theme is shared through the site shell; the live sample iframe receives origin/source-checked theme updates without reloading or losing edits. Standalone demo/reset/reload also follow the website setting, never the private app setting.
- Refreshed the sample playground with current Forest styling and a compact movement/connection/editing guide; advanced features remain in the private app.
- Production build, 78 unit tests, theme/demo isolation test and browser, gallery, interactions, motion, device-preview and spacing checks pass. Native installer files are unchanged by this website/demo-only update.

# Website Forest-green device previews (2.1.0)

- Recaptured the actual app in the Forest-green palette for desktop and mobile-responsive layouts.
- Added a Desktop / Mobile choice above the screenshots and in the enlarged gallery; all three feature tabs and gallery thumbnails follow the selected device.
- Mobile captures show the real 390×844 responsive UI; desktop captures remain 1440×900. No native installer changes.
- Production build, device-preview tests and website/gallery/interaction/motion/spacing regressions pass.

# Website spacing correction (2.1.0, no native rebuild)

- Hide the website page scrollbar without disabling wheel, touch or keyboard scrolling; app/popup scrollbar styling is unchanged.
- Contain the floating header margin to remove the unpainted 22px strip above the site.
- Checked Light/Dark at phone, tablet and desktop widths; browser and theme-motion regressions pass.

# Same-version 2.1.0 · build 2026120502

- Chosen primary workspace folder on Electron, compatible browsers and Android SAF; recovery cache, backups, reconnect prompt and preservation file before switching into a populated folder.
- Original-file permissions without attachment copying; bounded live previews and a reconnect action for missing originals.
- Optional inline slash suggestions that retain literal text; subtle block insertion controls; Ctrl+Space text/table formatting.
- Smoother folder/note reordering, explicit deletion, Trash purge confirmation, bounded dropdowns and recoverable pane controls.
- Selection-centered Tree/Horizontal tree/Radial Canvas arrangements; measured node heights and radial collision checks.
- Full-screen note dialogs, metadata editing from Notes, table borders, graph interaction lock, reading width/reduced motion and vertical Settings tabs.
- .vlm workspace/import/export association; themed in-app branding and stable installed icons.
- Repository-release native updater with download size/SHA-256 validation and explicit install confirmation; custom dark NSIS welcome artwork.
- Windows EXE and retained-certificate Android APK rebuilt. Visible version stays 2.1.0; Android versionCode/internal revision is 2026120502.

Publication and physical-device checks remain separate. Hash validation is not publisher code-signing. See UPDATE-2.1.md and VALIDATION.md.

---

# 2.1.0 correction pass — same version

- Moved dynamic Show/Hide folders inside the Notes list; Canvas folder picker is beside Tags. Added persisted pointer/keyboard resizing for both desktop panes, due-date sorting and All-notes folder badges.
- Replaced endless panning with a large finite workspace, retaining imported distant notes. Added exactly two directed layouts in a side-opening hover/click submenu: Tree and Horizontal tree, with safe disconnected/cyclic handling.
- Corrected visible-handle direction, group fan-out/fan-in and explicit edge selection; rectangle selection no longer counts an unclicked connection. Added delta-based movement/group/layout undo/redo and text-selection guards.
- Added theme-vs-white-paper PDF/HTML/Word exports, keeping actual content images and rendered chart/graph images in both. HTML/PDF also retain custom page wallpaper; Word uses the palette background.
- Added permanent folder removal from Trash without deleting its retained notes, improved native/pointer drag insertion feedback/ghost/autoscroll and completed Note terminology. Stable modal Escape listener prevents rerenders from swallowing dismissal.
- Added directed-layout/history tests plus real browser checks for pane persistence, both group connection directions, two layout options and submenu sides, note/folder grip dragging, folder purge and export appearance/embedded graphics. No package-version bump.

# 2.1.0 refresh — same version, expanded notebook experience

This replaces the prior 2.1.0 preview assets without changing package versions or Android versionCode 3.

- Split appearance into Light/Dark mode and 16 independently selectable color palettes: Slate, Forest, Crimson, Midnight Blue, Teal, Ocean, Indigo, Violet, Plum, Rose, Coral, Terracotta, Amber, Olive, Sage and Graphite. The picker is a keyboard-operable 4×4 matrix of quartered palette circles with names above. Legacy Midnight maps to Dark/Midnight Blue. Removed the hardcoded green-only notebook styling: all surfaces, controls and floating menus share the selected palette.
- Native Windows keeps the upper custom titlebar identity and hides the duplicate toolbar logo/name. Sound controls now live in Settings; storage usage is last. Persistence denial is explicitly distinguished from a failed save.
- Every flat folder has its own filtered Canvas showing the same notes as its list, retaining task positions, connections and a separately saved camera. Switching folders changes both views. All notes is an aggregate view; Unfiled has its own view. Folder deletion still retains notes in Unfiled; expandable folder entries in Trash show remaining associated notes. Enter submits folder creation only, not rename/delete dialogs. No nested folders.
- Notes now have clear card borders, checkboxes, Shift-range/Ctrl-or-Cmd selection, Select all, bulk move/delete/export, manual/created/edited/title sorting and a single top search field. Search matches contiguous partial titles, tags and body words; exact whole-word matches rank higher. Cached search fields and deferred query rendering reduce repeated work.
- Canvas Shift-drag selection exposes a visible selected-items action bar, bulk move, export, Delete and clear. Delete/Backspace handles multi-selection; connection-only deletion works. Group dragging saves every selected note position, and freshly created notes get nonoverlapping initial slots immediately. Deleting notes preserves their incident connections for note recovery; deleting connections alone removes those connections.
- Reworked right-click menus into viewport-bounded body portals; they no longer inherit canvas transforms or get clipped by panes. Arrow/Home/End keyboard navigation scrolls active options into view without closing the menu. Ordinary dropdowns, filter menus and the palette grid have keyboard controls too.
- Notes text editing is now a borderless, autosizing writing surface. Type / at the start of an empty paragraph/line for text, heading, code, images, table, chart or graph commands. Structured editors remain underneath so no original data features are removed. Ctrl/Cmd+Enter remains an alternative command-menu trigger. Type @ to search other notes and insert a stable-id internal link; mentioned notes open on click, and references are remapped on colliding full-backup merges.
- Added single-note and selection exports: PDF through system Print/Save as PDF; real Word.docx, Markdown, plain text, HTML and original-data JSON downloads/shares. Word supports headings/text/code/tables and embedded PNG/JPEG images; rich chart visuals use PDF, while Word/text formats include source data/formulas. Selected-note JSON is labeled separately from full v6 workspace backups.
- Preserved the original synthesized UI sounds and added quiet save/delete/restore/error earcons. Native pointer interaction unlocks/resumes Web Audio; the global Settings switch controls both interactions and events. No typing sounds or OS notification claims.

# 2.1.0 — a notebook first, a canvas when you want one

- Added a default three-pane folders → notes list → reader/editor workspace. Phones navigate between these panes instead of squeezing a desktop layout into the viewport. Notes/Canvas buttons retain the same underlying board, typed blocks and connections; the chosen view is saved.
- Folders can be created, renamed, reordered by drag or menu, deleted to Trash and restored. Deleting a folder retains its notes in Unfiled. Notes can be reordered by drag, menu or Alt+arrows, moved between folders, duplicated and deleted/recovered. Hover/focus reveals note actions and a separate delete icon; touch layouts always expose them.
- Read and Edit modes, formatted/raw source views, autosave, in-note Find, fullscreen reading/editing, print and every original block editor remain available. Raw editing handles text/headings/code; tables, images, charts and graphs retain their original structured editors under Formatted. Metadata actions preserve tags, status, priority and due date.
- Added customizable note/folder/view shortcuts alongside existing controls. Plain typing is not intercepted. Menus support keyboard navigation and meaningful phone filter labels.
- Added a blank-canvas context menu: new note at pointer, fit notes, origin, nearest note, notes layout and settings. Restored standard OS/canvas cursors and visible text carets instead of replacing the pointer with custom artwork.
- Replaced the Windows native menu/title frame with Vellum's own branded draggable title bar and minimize/maximize/restore/close controls. A narrowly scoped preload bridge keeps Node disabled, isolation/sandbox enabled and disallows arbitrary IPC. Normal window close waits for pending storage writes.
- Android's native content viewport now reserves system bars, display cutouts and IME insets, including Android15 edge-to-edge behavior. CSS safe areas, viewport-fit and constrained modal bounds are included as an additional browser/PWA safeguard.
- Moved the real workspace to IndexedDB, retaining demo isolation. Legacy localStorage board/config snapshots migrate transactionally before removal. Corrupt legacy settings do not discard migrated notes. Pending save failures are surfaced; backups remain essential. The usage panel reports serialized notebook data and browser-provided origin usage/quota, with a persistence request—not a fictitious fixed5MB allowance or unlimited-device-space claim.
- Backups retain folders, membership and list order. Merge remaps colliding folder/task/edge ids and preserves existing connections. Actual notebook/canvas/content screenshots were refreshed.
- Built fresh2.1.0 Windows NSIS and Android APK artifacts, including the previous interaction sounds and original CC0 soundtrack. Android versionCode3; its preview signing certificate matches the supplied2.0.1 APK. Windows remains unsigned and Android remains development-signed. Physical-target installation/upgrade/safe-area tests are still needed.

# Interaction audio & Between the Margins 404

- Added quiet, original Web Audio click/selection/open/close/theme earcons across the website and browser app. No hover or typing sounds. Website header and app toolbar offer a persistent UI-sound mute control; keyboard activation is supported.
- Rebuilt the 404 as a rotating vinyl portal with orbit rings, drifting numerals, interactive constellation sparks, signal responses, and home/canvas recovery links. The homepage hero remains stationary.
- Clicking the portal starts/pauses “Between the Margins,” a newly synthesized 72 BPM instrumental loop. No autoplay; independent music volume/mute controls. Music pauses when the page is hidden or left. Reduced-motion preferences stop decorative rotation.
- Included original Ogg/MP3 recordings, deterministic synthesis recipe and CC0 dedication in `public/audio/LICENSE.txt`. No reference-site music, recordings or sampled instruments were copied. CC0 is not a guarantee against erroneous automated Content ID claims.
- Added audio MIME/byte-range support to the static server and cached-track byte-range support to the service worker. Music works offline after the first successful precache.
- Added `npm run test:audio`. Production build, all 49 unit tests, audio, browser, interactions, gallery and direct/embedded motion suites pass.
- Updated browser/website source and live preview. Existing EXE/APK downloads have NOT been rebuilt for this audio update and do not contain these new changes.

# Gallery placement & glowing constellation update

- Explicitly centered the screenshot dialog in the viewport. The image has a bounded, centered `object-fit: contain` stage; fixed percentage-grid intrinsic image overflow that could push the image beneath the footer.
- Viewer height now follows the capture aspect ratio on tall/mobile screens, while remaining bounded on short/landscape screens. Added previous/next controls, live slide count, thumbnails and arrow-key navigation. Escape restores focus even after the opener image has remounted, and scrolling unlocks on close.
- Removed hero constellation rotation entirely. Each of the five actual icons is a keyboard-accessible button with a persistent selected glow. Satellite selections light only the matching curved connector; selecting Vellum illuminates all four.
- Connections now use cubic Bézier curves, with subtle flowing highlights and a still reduced-motion state. No orbit or layout rotation occurs on click, hover or pointer exit.
- Added `npm run test:gallery` for exact viewer centering, bounded images and reachable controls across seven screen sizes, plus gallery controls/focus and every icon's glow.

# Website motion update

- Organic light/dark transition enters from the upper-right and pours down the viewport with a curved edge. Native View Transitions are used in direct tabs; embedded previews and browsers without that API use an isolated static old-theme sheet with the same liquid geometry. This avoids an observed Chromium cross-origin iframe capture crash without disabling the preview animation.
- One sun disc morphs into a crescent; separate rays, stars and capture-layer blending avoid a hard icon swap.
- Logo leaves breathe subtly, open smoothly on hover/focus, and resume their idle motion without resetting the fold. Coordinated copper thread and highlight detail.
- Fixed conflicting hover/click transforms in the hero. Its button hitbox never rotates; only the inner artwork turns on explicit click/keyboard activation or idea selection. Pointer entry/exit no longer changes the stored angle.
- Added direct Notes/Data/Tasks/Code selectors, keyboard screenshot tabs, a gentle screenshot entrance, and smooth accessible FAQ expansion.
- Motion respects reduced-motion preferences. Theme changes serialize rapid clicks and clean up after resize, navigation or motion-preference changes.
- Website/source-only update; previously supplied native installers were not rebuilt for these website animation changes.

# 2.0.1 — guided playground & interactive identity

- Prevented same-frame site navigation from the embedded demo. Its brand is now a non-linking label; sample content links cannot navigate the frame. If the home/404 page is accidentally loaded inside a frame, it returns to `/demo`.
- Added a real guided-demo mode, not CSS-hidden controls: no create/import/export/settings/trash/print/delete/advanced-editor UI, and the corresponding app shortcuts cannot activate those paths. Sample movement, connections, reading, status exploration and text-only welcome-note editing remain. The full `/app` retains all features.
- Reset clears demo storage in the new iframe before the store loads, after the previous frame has flushed pending writes. Real workspace data remains separate.
- New original folded-leaf V identity, animated as inline SVG in the web/app header, plus matching favicon, PWA and desktop icons. Static installer icons intentionally do not animate.
- Persistent site-wide background tile field: proximity-based raised/shadowed squares, fixed to the viewport through the whole page, no pointer interception. Canvas work sleeps when the interaction settles; reduced-motion users get a still field.
- Added an interactive Capture/Connect/Explore workflow, keyboard arrow navigation, a native-dialog screenshot lightbox with Escape/return focus, scroll progress, section-aware navigation, back-to-top, pointer-following card highlights, floating hero labels and logo unfold interactions.
- Actual app screenshots were recaptured from the full application with a disposable sample workspace. These are not screenshots of an imagined mockup.
- Reviewed the KCCubes homepage in a browser, including cube interaction, scrolling through each section and its reveals, and navigation. Kept Vellum's own palette/branding rather than importing the other site's source or assets.
- Kept Electron as selected. Disabled delta-package optimization (no updater is shipped), using solid compression rather than a 1 MiB dictionary/non-solid payload. Compression level 5 bounds build memory on this worker. Full Chromium/runtime remains included; no UPX, outdated engine, missing fallback renderer or runtime downloader was used to disguise a smaller installer.
- Added `npm run test:interactions`; full app regression now seeds `/app` explicitly rather than relying on unrestricted demo controls.

Windows is still unsigned and Android is development-signed. Actual Windows installation/upgrade/uninstall and physical Android behavior remain unverified.

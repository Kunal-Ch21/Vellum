# Validation record

Completed in the provided Linux workspace:

- `npm run typecheck` — passed.
- `npm run electron:compile` — main/preload TypeScript passed.
- `npm run test` — 8 core tests passed (formulas, restricted math, scoped CSS, binary round trips, deduplication, checksum rejection, image rehydration, lazy attachment import).
- `npm run build` — Next.js production static export passed, including all three application routes.
- `postbuild` — `/app/version` generated with 38 SHA-256-verified production assets. Every manifest entry was independently rehashed against its output file.
- `npm run test:e2e` — Chromium passed: rich editor, wiki links, live formulas/chart, two-way Markdown, read-only lock, global search, theme switching, unsafe CSS rejection, slash insertion, binary export, persistence after reload, history UI, recoverable trash, 390px mobile layout, graph drawer, and interactive installer preview. No page errors.
- `node scripts/export-test.mjs` — actual Markdown, HTML, text, DOCX, and PDF downloads generated and signature-checked. VLM signature checked in the main smoke test.
- `node scripts/offline-test.mjs` — production app successfully reloaded fully offline after integrity-checked cache warmup.

Windows boundary: Electron source compilation was checked, but Windows NSIS compilation, executable signing, registry changes, actual installation/uninstallation, and native file association were not exercised here. No compiled `.exe` is included. Use `npm run dist:win` on Node 22.12+ on Windows, or run the included Windows build workflow.

Additional implementation boundaries and exact test commands are documented in README.md. Offline browser behavior and local persistence remain subject to browser storage policies; export backups of important notes.

## Vellum 1.1 visual and interaction update

Revalidated after the glass UI, logo refresh, context menus, fullscreen workspace, and shortcut catalog changes:

- TypeScript and Electron main/preload compilation passed.
- 9 core tests passed, including exact shortcut modifier matching and uniqueness.
- Production build passed; the regenerated manifest contains 42 hashed assets.
- Dedicated `test:ui` Chromium checks passed for non-active note context actions, editor insertion submenu, data-block shortcuts, fullscreen edit/read, read-only context restrictions, absence of the removed message, all four mode shortcuts, searchable shortcut reference, sidebar collapse, context popup bounds, keyboard navigation, mobile layout/fullscreen, and logo loading. No page errors.
- Existing editor/data/theme/history/trash/import-export smoke test passed again.
- Actual MD, HTML, TXT, DOCX, and PDF files were generated and signature-checked; VLM generation was checked by the main smoke test.
- Production offline reload passed again with the local font, refreshed icons, and stylesheet cached.

The new note fullscreen is intentionally an app-viewport focus workspace, not browser/OS fullscreen. Clipboard menu actions remain subject to browser permissions, and native text-input context menus are preserved. Keyboard combinations reserved by the OS/browser may require using their equivalent UI controls.

## Vellum 1.2 spacious workspace

Revalidated on the production static export after simplifying the interface:

- TypeScript, Electron main/preload compilation, and the Next.js production build passed.
- All 9 core tests passed, including uniqueness and exact modifier matching for the expanded 52-shortcut catalog.
- Updated UI and smoke tests passed with the single view picker, optional formatting, menu-based history/fullscreen/graph access, and floating mobile tools.
- Dedicated refinement tests passed: formatting toggle and shortcut, automatic panel hiding in read-only, graph/outline overlays, collapsed connections, mobile sidebar, insertion and formatting panel bounds, theme persistence, and no horizontal document overflow at 320, 360, 390, 768, 1024, 1280, and 1512px. No browser page errors.
- Visually inspected desktop, mobile, mobile formatting, dark mobile, and desktop graph views.
- Actual MD, HTML, TXT, DOCX, and PDF downloads passed signature checks; VLM passed the main smoke test.
- Production PWA offline reload passed after integrity-checked cache warmup.
- `/app/version` returned HTTP 200 JSON; all production integrity entries were independently rehashed.

Preview uses the production static server on port 3000. Existing user theme choices are retained; Paper is the default for new installations. Windows packaging/testing boundaries above still apply.

## Vellum 1.3 interaction polish

Validated on the final production export:

- `npm run typecheck`, production `npm run build`, and Electron main/preload compilation passed.
- All 10 core tests passed, including shortcut event capture, resolution, unassignment, and multi-action collision detection.
- `test:polish` passed for themed picker families, listbox keyboard navigation/selected state, editor focus after formatting, read-only disabling, fullscreen next to the picker, target-specific note More/Trash controls, duplicate warnings and blocked save, Escape cancellation while recording, actual remapped Bold execution, suppressed previous Bold/Italic bindings, saved note/shortcut persistence, reset to defaults, mobile popup bounds, dark-theme surfaces, touch-visible note controls, seven viewport widths, and reduced-motion styles. No browser page errors.
- Existing UI, full smoke, and refinement tests passed after migration from native select interaction to the custom listboxes.
- Actual MD, HTML, TXT, DOCX, PDF, and VLM exports passed download/signature tests. Integrity-checked PWA offline reload passed.
- Visually inspected desktop/mobile picker surfaces, mobile shortcut editing, duplicate feedback, note-hover controls, and dark-theme picker styling.
- The production `/app/version` endpoint and all listed asset hashes were independently checked again.

No remote push or deployment was performed. The preview remains on port 3000. Windows installer/signing/native-runtime boundaries above are unchanged.

## Vellum 1.4 organization and dialogs

Validated on the final production build:

- TypeScript, Next.js production static export, and Electron main/preload compilation passed.
- All 12 core tests passed. New tests cover note movement/order without content mutation, folder ancestry/path calculation, folder ordering, rejection of cyclic or nonexistent parents, and content-preserving deletion including destinations for trashed notes.
- `test:organization` passed using actual browser drag/drop: move notes between folders, reorder notes, nest folders, reorder root folders, move via the searchable dialog, and use top/bottom commands.
- Custom prompt validation, folder creation/rename/subfolder creation, deletion cancellation, non-empty folder deletion preserving notes and subfolders, persisted organization after reload, and deleting the entire folder tree without starter-folder resurrection passed.
- Custom link entry and invalid-URL feedback passed. Styled note-trash confirmation, nested permanent-deletion confirmation cancellation without dismissing Trash, and actual permanent deletion passed. No browser prompt/confirm dialogs or page errors were observed.
- Mobile folder moves/rename cancellation and rounded search focus without the rectangular inner outline passed. Visually inspected desktop search focus, custom folder prompts/deletion, and mobile destination/rename dialogs.
- Existing UI, smoke, interaction-polish, and refinement browser suites all passed.
- Actual MD, HTML, TXT, DOCX, PDF, and VLM downloads passed signature checks; integrity-checked offline PWA reload passed.
- `/app/version` returned HTTP 200 JSON, and every production integrity entry was independently rehashed.

Desktop drag/drop uses native HTML drag events. Touch and keyboard use the equivalent menu and Move-dialog operations. Browser/OS-controlled installation dialogs are not replaced. Windows executable/signing/native-runtime limitations remain unchanged. Preview stays on port 3000; no remote push or deployment was performed.


## Vellum 1.5 data studio

Validated against the production preview on port 3000:

- TypeScript, Electron main/preload compilation, and Next.js production static export passed.
- 14 core tests passed, including rectangular paste expansion, limits, relative/absolute reference translation, safe expanded formulas, and degree-mode trig.
- New `npm run test:data` passed: custom bulk Trash confirmation/cancel, selected/all restore and delete, durable deletion after reload, native pointer drag between blocks, rectangular selection, fill down with formula translation, internal clipboard paste with table expansion, formula autocomplete, long dropdown End-key scrolling with bounding-box assertions, `/link` note picker, all eight chart types, title/color configuration, resize and move-up controls, persisted block sizing/order/config through Markdown and reload, graph expression helpers/colors/degrees/presets, SVG/CSV downloads, mobile width, and read-only controls. No page errors.
- Existing UI, smoke, polish, organization, and refined-layout Chromium suites passed again. These cover seven responsive widths, theme/shortcut persistence, reduced motion, fullscreen editing/reading, folder organization, search, links, history, and menus.
- Actual MD, HTML, TXT, DOCX, PDF downloads generated and signature-checked. VLM binary export was checked by the smoke suite. Production offline reload passed.
- `/app/version` responded with JSON; all 43 listed output assets were independently rehashed and matched.
- Embedded graph resize was additionally exercised with real pointer input; both width and SVG height changed. Chart resize/reorder persistence is covered by the dedicated browser suite.

Boundaries: tables are spreadsheet-style, not a full spreadsheet replacement; row/column structural changes and sorting do not rewrite dependent formulas. Optional chart controls are type-specific; second series uses the next data column. Graph blocks share note graph data. The app remains local-first, without cloud synchronization. Windows installer build/signing/native installation were not performed in this Linux workspace; no compiled or Windows-tested executable is included.

# Vellum

**A little space for big ideas.** A local-first notes studio for the web, Android via installable PWA, and Windows via Electron.

## Run

Use **Node.js 22.12+** (the Windows packaging toolchain requires it).

```sh
npm ci
npm run dev                  # http://localhost:3000
```

The development server binds to `0.0.0.0` and permits the Arena preview host. No API keys, account, backend, CDN fonts, or external graphing services are required.

```sh
npm run typecheck
npm run test                 # binary, formula, graph expression, and CSS safety tests
npm run build                # Next static export, then SHA-256 asset manifest
npm start                    # production static server, default port 3000
```

Set `PORT=3001` to change the production port. `npm start` serves `/app/version` as JSON. Static-only hosts can serve `/app/version/index.json`; the updater uses that portable URL.

### Browser tests

```sh
npx playwright install --with-deps chromium
PORT=3001 npm start
# In another terminal:
npm run test:e2e
node scripts/export-test.mjs
node scripts/offline-test.mjs
```

`VELLUM_TEST_URL` overrides the main smoke test URL. Tests use an isolated browser profile; they do not touch your real notes. Service workers are deliberately disabled in editor smoke tests, and tested separately in the offline test.

## A tour

- **Editor:** Tiptap, selection formatting bubble, desktop formatting strip, mobile bottom toolbar, headings, bold/italic/underline/strike, lists, checklists, quotes, links, images, files, dividers, and collapsible toggle blocks. All insertion and formatting have UI controls.
- **Insert:** type `/` for a searchable, keyboard-navigable block menu. `/link` opens a searchable note picker (existing `[[Title]]` links still load). Wiki links resolve to other notes; backlinks collect at the bottom.
- **Modes:** Formatted, Markdown, Split, Read only. Raw Markdown synchronizes in both directions. Split stacks on small phones. Read-only removes editing controls and sets titles, table cells, equations, and the editor to non-editable, avoiding soft keyboard activation.
- **Code:** lowlight syntax highlighting, auto-detection, language selector, line numbers, copy button. Notes do **not** execute code.
- **Data:** editable tables with cell selection and formula bar. Supports `SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, ranges, references, and arithmetic, with circular-reference detection. Add rows with the table footer. Chart blocks bind to a table using their source dropdown and switch between bar, line, area, and pie.
- **Graphs:** a self-contained SVG coordinate plane (no external Desmos dependency), multiple explicit `y = f(x)` expressions, an `a` slider, zoom, drag-to-pan, and coordinate tracing. Try `sin(x) * x` or `a * x^2`. Mathematical expressions are parsed through a restricted mathjs AST, not JavaScript evaluation.
- **Organization:** nested folders, pinned notes, tags, title/body/tag/code search, in-note find and replace with previous/next navigation, heading outline drawer, automatic snapshots with text diff and full-note restore, and 30-day trash.
- **Themes:** Paper Light, Midnight OLED, Sepia, Nord. Settings also include typeface, spellcheck, saved export defaults, and a CSS editor/upload panel. Custom styles are parsed, selector-scoped to the note canvas, and rejected if they contain imports, URL loads, escapes, executable legacy CSS, unsafe at-rules, or overlay positioning.
- **Exports:** `.vlm`, `.pdf`, `.docx`, `.md`, `.html`, `.txt`. Image, attachment, and theme preferences are saved in Settings. Attached binary files can be embedded in Vellum/PDF; otherwise attachment blocks remain lightweight reference cards.
- **Import:** use the note's `…` menu to import `.vlm`, `.md`, or `.txt`.
- **Shortcuts:** Ctrl/⌘ K global search, Ctrl/⌘ N new note, Ctrl/⌘ F in-note find. Native editor shortcuts also work.

## Binary container

`lib/vlmBinary.ts` uses this little-endian format:

| Segment               | Format                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Magic header          | 8 bytes: `56 4c 4d 30 31 01 00 00` (`VLM01`, version 1, reserved)                                          |
| Note stream           | fflate-compressed JSON containing Markdown and structured table/graph metadata                             |
| Asset streams         | Raw binary bytes, deduplicated by SHA-256                                                                  |
| Cross-reference table | UTF-8 JSON with stream offset/length/hash, unique asset offsets/lengths/hashes, and named asset references |
| Footer                | 8-byte XREF offset + 8-byte XREF length + 8-byte `VLMXREF1` signature                                      |

Embedded image data URLs are replaced by asset IDs in the compressed note stream, avoiding duplicate base64 payloads. They are hydrated when displaying the note.

`VlmReader.open(blob)` reads only the header, footer, index, and compressed note stream with `Blob.slice()`. `getAsset(id)` reads and verifies one asset on demand. The UI's `importVlm()` validates all checksums sequentially before accepting a file, but keeps non-image attachments as Blob-backed lazy references in IndexedDB rather than materializing all of them. Displayed images are hydrated. Full validation necessarily scans attachment bytes; Web Crypto SHA-256 temporarily holds one asset at a time. `readVlm()` is an intentionally eager convenience API for tests and consumers that want a complete in-memory document.

The importer checks signatures, integer boundaries, non-overlapping offsets, asset references, document/table/graph structure, and SHA-256 checksums. Note decompression is streamed with a 20 MB retained-output limit. Checksums detect corruption; they are **not** a cryptographic signature proving the publisher's identity.

## PWA and hash-manifest updates

- `public/manifest.json` and generated 192/512px icons support browser installation. On Android, install through Chrome's **Install app / Add to Home screen**. This project does not produce an Android APK.
- `scripts/generate-version.mjs` runs in `postbuild`, hashes exported assets, and generates `public/app/version/index.json` plus the production `/app/version` representation.
- `public/sw.js` stages verified resources in a new cache, copies unchanged resources from the old cache without downloading them, omits deleted paths, and commits using a single metadata pointer.
- First cache warmup is silent. Subsequent versions display a non-blocking refresh banner. Activation is acknowledged over a MessageChannel before reload.
- A previous cache is retained until the new app acknowledges a successful boot; reported errors or an unconfirmed failed navigation trigger rollback.
- The service worker is **production-only** to avoid caching development hot-reload assets. Verify offline use with `npm run build && npm start` on HTTPS or localhost. Browser-controlled installation and persistent storage policies still apply.

## Windows desktop and installer

```sh
# Develop with npm run dev running in another terminal:
# PowerShell:
$env:VELLUM_DEV_URL = 'http://localhost:3000'
npm run electron:dev

# Build the installer on Windows with Node 22.12+:
npm run dist:win
```

The packaging command prepares `build/installer.nsh`, branded BMP sidebar/header artwork, and the ICO from the persistent `packaging/` source files, then compiles the web app and Electron wrapper and invokes electron-builder. The unsigned `.exe` is written to `release/`. A Windows workflow is included in `.github/workflows/windows.yml`.

The Electron wrapper has a frameless titlebar, context-isolated/sandboxed preload, disabled Node integration, a restricted local-content protocol, allowlisted IPC channels, external-link handling, single-instance behavior, and `.vlm` open-file delivery. The NSIS setup adds a branded welcome/finish experience and interactive options for directory, `.vlm` registry association, desktop/Start Menu shortcuts, and initial theme. The selected theme is saved as `resources/initial-config.json` and applied on the first run, without overriding later user settings.

**`/installer-preview/`** is an interactive browser design preview. It never changes your filesystem or Windows Registry. The real installer uses branded native NSIS pages and the same choices; it is not a pixel-identical webview of that preview.

**Native verification boundary:** TypeScript compilation of `electron/main.ts` and `preload.ts` is verified here. The `.exe` has not been compiled, signed, installed, or exercised on Windows in this Linux environment. Run the supplied Windows workflow and test association/uninstall behavior before shipping. Code signing is intentionally not configured; an unsigned installer may trigger SmartScreen.

## Project map

```text
app/                       Next.js routes, responsive themes and styles
components/Studio.tsx      Workspace, navigation, IndexedDB persistence
components/Editor.tsx      Tiptap, slash/wiki menus, raw sync, formatting
components/DataBlocks.tsx  Formula tables, table-bound Recharts blocks
components/Graph.tsx       Local pan/zoom/trace function plotter
components/Modals.tsx      Search, export, themes, history, trash
lib/db.ts                  Dexie schema and trash retention
lib/formulas.ts            Spreadsheet formulas and restricted graph parser
lib/cssSanitizer.ts        Parsed, scoped custom CSS validation
lib/vlmBinary.ts           Binary reader/writer, lazy asset resolution
lib/exporter.ts            Six local export formats
lib/otaUpdater.ts          Service-worker registration and update signaling
public/sw.js               Integrity-checked transactional delta cache
scripts/                   Build manifest, static server, browser checks
packaging/                 Persistent NSIS source and branded artwork
build/                     Recreated installer resources (generated)
electron/                  Isolated Windows desktop wrapper
```

## Practical boundaries

- PDF output is rasterized/paginated with html2canvas + pdf-lib, not a selectable-text/typesetting engine. Binary attachments are native PDF attachments when enabled.
- DOCX is a portable text/heading/image representation, with data tables represented as aligned row text and charts rasterized. It is not a lossless Word round trip of the interactive editor. HTML and Markdown preserve the relevant text; custom block HTML contains Vellum IDs, so `.vlm` is the lossless format for editable structured data.
- Current-theme export preserves palette and permitted custom canvas styles; cross-format pixel fidelity is not guaranteed. Images are PNG/JPEG-friendly in DOCX.
- Graphs currently support explicit functions of `x`, one named variable `a`, and listed standard functions; not implicit equations, arbitrary slider variables, or a full symbolic CAS.
- Tables have fixed columns per block and an add-row UI; they are not a complete Excel implementation. Standard aggregations and arithmetic work; nested aggregate functions and cross-table formulas are not supported.
- Version snapshots keep at most 100 per note and are throttled to approximately 30 seconds while editing. Markdown diffs do not separately visualize table-cell differences, but restoring a snapshot restores the entire structured note.
- Browser data is scoped to the current origin/device. No cloud sync, encryption-at-rest, collaborative editing, or automatic external backups are implied. Export `.vlm` backups before clearing browser storage.
- This is an implemented application and build scaffold, not a completed security audit or Windows release certification.

## Vercel deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the included static `out/` deployment configuration, exact Vercel settings, and corrected commit identity.

## Spacious workspace update (1.2)

The workspace puts the document first: a clean Paper default, neutral surfaces, blue accents, generous spacing, locally bundled Inter typography (OFL license in `public/fonts`), custom scrollbars, and reduced-motion-aware transitions. All four themes remain available, and existing theme and typeface choices are preserved.

- **Less chrome:** one header with a view picker, optional formatting, export, and a More menu. Notes appear once in the collection tree. Graph explorer and note outline open as floating panels rather than permanently reducing the writing area. Connections are collapsed by default.
- **Tools on demand:** use Format or **Ctrl/Cmd+Shift+M** for the formatting panel. Use slash commands, the editor context menu, or **Ctrl/Cmd+Alt+/** to insert a block. Mobile has a floating Insert / Format / Checklist / Undo dock, with formatting in a dismissible panel.
- **Responsive spacing:** larger document titles, more relaxed line spacing, rounded controls, quieter metadata, and comfortable touch targets. Layouts are checked from 320px to 1512px.

- **Right-click menus:** note rename/pin/duplicate/export/history/trash; folder creation/rename; editor copy/cut/paste/select-all/formatting and an insertion submenu. Native text-field menus are intentionally retained for cell values, titles, and raw Markdown. Clipboard permissions may require Ctrl/Cmd+C/V instead of a menu action.
- **Note-only fullscreen:** use the fullscreen button beside the view picker, choose **More → Fullscreen note**, or press **Ctrl/Cmd+Shift+F**. The note fills the app viewport without browser fullscreen permission, with an independent **Edit / Read** switch. Escape exits fullscreen without changing the chosen view mode. The old read-only message is removed entirely.
- **Keyboard reference:** **Ctrl/Cmd+/** opens a searchable catalog of 52 shortcuts. **Shift+F10** opens the custom context menu. Modes use **Ctrl/Cmd+Shift+1–4**; heading levels use **Ctrl/Cmd+Alt+1–3**. Data blocks use **Ctrl/Cmd+Alt+T/C/G** for table/chart/graph. The sidebar toggles with **Ctrl/Cmd+\\**. OS/browser-reserved combinations may not be delivered to web apps; UI actions remain available.
- **Enhanced logo:** based on the user-supplied V mark, with a polished cyan/blue material finish. Web, PWA, preview, favicon and Windows ICO assets use the refreshed identity. The full-resolution generated source is retained in `branding/` and a small transparent WebP is used in the interface.
- **Export compatibility:** modern CSS Color 4 values are normalized only inside the screenshot export clone so PDF/DOCX canvas rendering keeps working; the live app retains its own styles.

`npm run test:ui` exercises the redesign, context actions, fullscreen edit/read locking, shortcuts, popup bounds, responsive mobile toolbar, and logo loading against a production server on port 3001.

`node scripts/refined-test.mjs` checks on-demand panels, mobile insertion/formatting, theme persistence, and seven viewport widths. All browser test scripts accept `VELLUM_TEST_URL` (default `http://localhost:3001`).

## Interaction polish (1.3)

- **Designed dropdowns everywhere:** a shared themed picker replaces native select menus for view mode, paragraph style, code language, chart type, chart source, and note typeface. Menus use a selected checkmark, hover/keyboard highlighting, Arrow/Home/End navigation, type-ahead, Escape dismissal, and viewport-aware placement. Popovers are portaled so editor and modal overflow cannot clip them.
- **Fullscreen within reach:** a dedicated fullscreen button sits directly beside the view picker on desktop and mobile. The fullscreen workspace still offers Edit / Read and an exit control.
- **Editable shortcuts:** open **Keyboard shortcuts** in the library, or use **Ctrl/Cmd+/** by default. Select a binding and press a combination; clear individual bindings, restore individual defaults, or reset all. Changes are staged until **Save shortcuts**. Duplicate combinations list the conflicting action names and disable Save until resolved. Bindings persist on the device, update context-menu hints, and suppress replaced built-in editor bindings. Plain character keys are not accepted as standalone bindings, so normal writing stays available. Browser/OS-reserved combinations can still take precedence.
- **Note actions:** hover a note or focus its controls to reveal **More** and **Trash**, targeting that note without navigating away from the open document. Touch devices display both actions without requiring hover. Trashed notes remain recoverable through Trash.
- **Motion system:** shared 120/190/260ms timing tiers, settle easing, anchored popover entrances, layered dialog/panel reveals, tactile press feedback, brief document-switch fades, search-result choreography, and smooth surface-color changes. No decorative infinite motion or scroll-jacking was added. Reduced-motion preferences disable non-essential animations, including JavaScript document transitions; reduced-transparency/high-contrast preferences use solid panel surfaces.

### Motion references

The implementation uses Vellum-specific styling and follows the functional, consistent motion principles in [Fluent 2 Motion](https://fluent2.microsoft.design/motion) and the interaction-animation guidance in [WCAG 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html).

`npm run test:polish` checks the custom pickers, adjacent fullscreen control, hover/touch actions, actual shortcut remapping and old-binding suppression, duplicate handling, persistence/reset, dark theme, responsive bounds, and reduced motion.

## Library organization and custom dialogs (1.4)

- **Drag notes between folders:** on desktop, drag a note onto a folder row. Drop above/below another note to reorder it. Valid targets show a blue insertion line or an inside-folder highlight, and collapsed destinations can expand while hovering.
- **Move and reorder folders:** drag onto the center of another folder to nest it; drop at a row's upper/lower edge to place it before/after that folder. The Unfiled/top-level target brings a folder back to the root. A folder's notes and nested folders travel with it. Moves into itself or a descendant are rejected.
- **Keyboard/touch alternatives:** the note/folder More menu and right-click menu offer **Move…**, **Move up**, **Move down**, **Move to top**, and **Move to bottom**. The Move dialog includes searchable full folder paths, a top/bottom position picker, and a top-level/Unfiled destination. Invalid destinations are excluded. Already-at-boundary actions are disabled. On touch devices, use these menu controls rather than relying on native drag gestures.
- **Folder management:** create, rename, nest, and delete folders from their menus. Deleting a folder keeps its contents: direct notes move to its parent (or Unfiled notes at the root), and direct subfolders move up one level with their own contents intact. The custom confirmation explains the destination before deletion. This action does not trash the folder's notes.
- **Persistent organization:** optional per-item ordering is backwards-compatible with existing notes/folders. Notes and the folder tree are saved together in one IndexedDB transaction. Deleting every folder remains a valid empty-folder state after reload. Imports with missing destinations appear in Unfiled notes.
- **Designed prompts:** folder naming/renaming, deletion confirmations, tag removal, creating missing wiki-linked notes, web-link entry, and permanent note deletion use Vellum dialogs rather than browser prompt/confirm boxes. Dialogs provide input validation, Cancel/Escape, focus containment, and a separate top layer for confirmations launched from another modal. Browser-controlled installation UI is intentionally unchanged.
- **Search focus:** note search, shortcut search, and move-destination search use one rounded outer focus treatment, without an extra rectangular input outline. Find/replace fields keep a deliberate field-level focus treatment.

Run `npm run test:organization` against the production server (`VELLUM_TEST_URL` supported) for real desktop drag/drop, menu moves, safe deletion, persistence, mobile move controls, and custom prompt/search-focus regression tests.


## Vellum 1.5 — data studio and glass controls

- **Trash:** select individual notes or select all; restore or permanently delete selected notes, restore all, or delete all. Permanent deletion has a custom confirmation and also removes associated history snapshots.
- **Quieter workspace:** spacious document rows, translucent floating tools and dialogs, rounded controls, responsive layouts, and reduced-motion/transparency support.
- **Keyboard dropdowns:** Arrow keys, Home/End, type-to-find, Enter, and Escape; the highlighted option scrolls within its own list, not the document.
- **Tables:** drag or Shift-click for a rectangular range; Shift+arrows to extend; Tab/Shift+Tab and Enter/Shift+Enter to navigate. F2 or double-click enters text editing. Ctrl/Cmd+A selects the table. Copy/paste tab-separated ranges; app-internal copies preserve and translate relative/absolute references. The formula bar has function suggestions. Table actions include fill down/right, clear, row/column insertion/deletion, sorting, and renaming. Range summaries show sum/average. Limits: 10,000 cells, 1,000 rows, 100 columns.
- **Formula helpers:** SUM, AVERAGE, MIN, MAX, COUNT, ROUND, ABS, SQRT, FLOOR, CEIL. Use ordinary A1 references, ranges for aggregates, and `$` to lock references when copying/filling. This is a lightweight spreadsheet-style table, not a full spreadsheet engine: structural row/column edits and sorting do not rewrite dependent formulas. F2 allows native text copy/paste inside a cell; otherwise copy/paste acts on the selected range.
- **Charts:** bar, line, area, pie, donut, scatter, radar, stacked bars; source-table and label/value selectors, title, color, grid, legend, labels, second series, smoothing. Some controls apply only to chart types that support them; the optional second series uses the next column.
- **Graphs:** per-curve colors, expression suggestions, presets, grid/axes, degree mode, line width, curve selector, value/slope inspector, SVG and sampled CSV export, pan/zoom/trace. Embedded graph blocks share the note's graph data, as before.
- **Document blocks:** hover/focus a table, chart, or graph for its drag handle, move-up/down controls, full-width reset, delete, and lower-right resize handle. Width/height/order and chart settings survive Markdown round trips and reloads. These are in-document blocks, not a free-position canvas.
- **Link notes:** type `/link`, press Enter, search a note, then press Enter again. `/web-link` uses the validated web-link dialog. Old wiki links remain compatible.

Run `npm run test:data` for the dedicated data-studio browser regression (set `VELLUM_TEST_URL` to the running production preview, or it defaults to port 3001).

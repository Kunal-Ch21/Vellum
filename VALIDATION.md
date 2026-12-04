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

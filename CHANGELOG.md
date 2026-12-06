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

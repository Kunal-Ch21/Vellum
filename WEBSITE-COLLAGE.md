<!--
Vellum project attribution
Project maintainer: KUNAL CHERALA
Canonical repository: https://github.com/Kunal-Ch21/Vellum
Third-party notices and licenses remain applicable.
-->
# Website update — one sliding device collage

Website-only update on top of stable Vellum 1.0.0. Native installers, their checksums, public version and internal build are unchanged. No release upload, Git push or live-site deployment was performed by this update.

## Implemented

- Replaced the static 2×2 overview, duplicate large screenshot and four labeled tabs with **one four-image sliding collage**.
- Neighboring screenshots remain visible, overlap at opposing angles, and slide/rotate smoothly into a straight front-facing view. Clicking a visible neighbor brings it forward; clicking the front opens the existing fullscreen gallery.
- Removed “The big picture”, “The connected canvas”, “The little details”, and “The curious questions” tab buttons. Compact previous/next controls and a noninteractive progress indicator replace those tabs.
- Desktop screenshots sit in laptop-style frames with window chrome and a base. Switching to Mobile smoothly interpolates frame width, aspect ratio, corner radius and position, hides laptop details, reveals phone status/camera/home details and crossfades to genuine mobile screenshots. The four card DOM nodes persist through the transition rather than being remounted.
- Automatic sliding every 4 seconds while the collage is in view; pause/play control. Autoplay pauses during image hover, keyboard image/navigation focus, fullscreen viewing and hidden-page state. Reduced-motion preference disables automatic sliding and minimizes transitions.
- Swipe/drag and keyboard left/right navigation. Accessible names, manual-change announcement, fullscreen keyboard navigation and focus return retained.
- Light/dark screenshots and the isolated interactive demo remain supported. Refreshed app screenshots from the stable 1.0 UI using sample data, not private notes.

## Verification

Passed TypeScript check, production build, 105 unit tests / 12 files, and browser suites:

- `collage-test`: single collage/no old tabs or duplicate preview; all four frames; visible neighbor click; slide rotation ending straight; intermediate Desktop→Mobile interpolated width; dual-image crossfade; persistent frame DOM; full-gallery focus return; six responsive viewport sizes in both device modes; keyboard navigation; reduced motion; automatic advance; hover/manual pause; swipe event handling; no page errors.
- `gallery-test`: seven desktop/phone/landscape dimensions, image fit/centering, keyboard/buttons/thumbnails, Escape and original-trigger focus.
- `device-preview-test`: real desktop/mobile assets, device changes inside fullscreen gallery, navigation and responsive bounds.
- `theme-demo-test`: theme-correct screenshots and live demo synchronization without losing sample edits or changing private configuration.
- `v25-site-test`: collage screenshot assets, light/dark and desktop/mobile, gallery and demo restrictions.
- Broad `browser-test`: website interactions, demo, private app and exports/imports, five responsive widths and release-download integrity.

Existing website test selectors were updated for the intentionally removed tab/large-preview DOM. Background-frame tests navigate with arrows rather than attempting to click an occluded center point of an overlapping image. A real exposed-neighbor click is covered separately.

## Run / deploy

Node 22.12+:

```bash
npm ci
npm run build
npm start
```

`dist/` is the website output. Existing deployment configuration can build from the updated source. The existing `public/downloads/releases.json` still references the published 1.0.0 installer assets; there is no need to replace EXE/APK/update.json for this website-only visual change.

```bash
VELLUM_TEST_URL=http://localhost:3000 npm run test:collage
```

The live preview uses the local build. Publishing your production website still requires pushing/deploying the source through your normal workflow. Do not force-push over newer remote changes.

## Countdown and attribution follow-up

The active dot now expands into a track with a continuously filling bar driven by the same elapsed timer that advances slides. Pausing retains elapsed progress; resuming continues the remaining time. The Play control works while the pointer/focus stays on it. Hidden pages, fullscreen viewing and reduced-motion preferences suspend autoplay appropriately. The Source origin footer points at https://github.com/Kunal-Ch21/Vellum. Important source files carry project-attribution headers (see NOTICE.md); third-party notices are preserved.

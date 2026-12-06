# Vellum 2.6.0 validation

Version 2.6.0 · build2026120505.

## Passed

- TypeScript/Vite production build; **90 unit tests / 10 files**. Four new menu utility cases cover below/above/already-visible option reveal, no page scroll and keyboard ownership.
- `scripts/v26-test.mjs`: Ctrl+Space opens formatting, seven Down/Up/Home/Enter operations keep the same note and insert correctly; Settings uses one mode switch/no Mode dropdown; switch thumb/icon remains within its track; stable 720px tabs; directly visible bindings with actual record/save persistence; search across volume/folder/update/shortcut settings and no-results/clear; long 50-folder dropdown active option tracking and scrolling with Up/Down/Home/End; topbar filter key focus; palette grid keyboard navigation, viewport bounds and scroll-out dismissal on desktop/phone/landscape; refreshed Help search.
- `scripts/v26-data-menus-test.mjs` passes twice sequentially: column-type options keyboard/escape; function-suggestion arrow scrolling/insertion; long nested tag-list reveal and attachment. Hover highlighting uses pointer movement rather than pointer entry so scrolling under a stationary cursor cannot reset keyboard navigation.
- Browser, Notebook, Polish/Extended (32 palette/mode combinations), Next Notebook, Arrangement and History Views regressions pass. Existing Mode-dropdown assertions were updated to the intended switch, not removed without replacement.
- v2.5 full-screen/selection/pane/audio/ZIP merge regressions and site collage/locked-demo tests pass.
- Theme/demo isolation, Gallery, Interaction, Motion, Embedded Preview Motion, Audio, Device Preview, Site Spacing, Export Appearance, Folder Storage, Folder Without Cache and Update Validation pass.
- Linux Electron desktop restart/export/custom chrome, actual chosen-folder JSON writes, live-original edits/reconnect and compressed .vlm association into the chosen workspace pass.
- Windows Electron NSIS build and 7-Zip archive integrity test; packaged 2.6.0/native bridge verification; final native JS/CSS match final production assets.
- Android offline Gradle/JDK21 build; APK package versionName2.6.0/versionCode2026120505, minSdk23/targetSdk35; retained v1/v2/v3 preview signature verified.

## Exact artifacts

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| Vellum-2.6.0-Windows-x64-Setup.exe | 105604430 | `e0c23db198516345006d3423fd41510d23e7e9d1827b6eeaa59a460502b57ef4` |
| Vellum-2.6.0-Android-preview.apk | 5234834 | `31e8edf8b912572d3ebf10e8da560b7b8ba55e5ba01d8425b4625aa8b2207554` |

Android preview certificate SHA-256: `33dc859a5e4cb6c0285538ecd367dcb1b756b0a5fcfbea506e5a38f1b66be4bc` (unchanged).

## Limits

No physical Windows/Android install/uninstall/upgrade; no physical keyboard/IME/system-bar/Android provider or external file association verification; no live updater download/install/restart. Linux Xvfb is not Windows. Windows is unsigned; Android is development-signed. Independent backups remain necessary. No remote source push, release upload or website deployment was performed. The release URLs are intended publication locations, not a claim that this new release is live.

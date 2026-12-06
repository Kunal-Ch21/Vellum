# Vellum follow-up

Completed and tested:
- Preserve the uploaded canvas app and original backup format.
- Rename to Vellum; add showcase site, accurate screenshots, isolated live demo and custom 404.
- Verify existing origin/nearest-task controls and title click/double-click behavior.
- Fix rapid-save race, canvas-fit timing, canceled resize cleanup; add keyboard resizing, modal focus containment and storage error warnings.
- Bundle for Electron and Capacitor; Android backup sharing and print bridge.

Before declaring a public production release:
- Test installation, upgrade, uninstall, printing, export/import, external links and shortcuts on real Windows hardware.
- Test APK installation, data retention, back behavior, file sharing/import, printing, image picking, keyboard and canvas gestures on physical Android devices and supported WebView versions.
- Supply owner-controlled Windows code signing and Android release signing. Store signing secrets outside the repository.
- Consider IndexedDB for image-heavy boards; until then, heed localStorage warnings and export backups.
- Optional future cloud sync is out of scope; do not imply it exists.

# Vellum — project attribution

Canonical project repository: **https://github.com/Kunal-Ch21/Vellum**

Project maintainer: **KUNAL CHERALA**.

Copyright © 2026 KUNAL CHERALA for original project contributions, to the extent owned by the author. Existing copyright notices, third-party ownership and applicable licenses remain unaffected. See SOURCE-PROVENANCE.md and bundled font/dependency licenses for provenance and third-party notices.

Repository-attribution comments identify the Vellum project; they do not assert exclusive authorship of dependencies, generated components or third-party material. This notice is a provenance record, not a new software license and not a change to any existing license or permission.

Adding a URL or comment cannot prevent copying, prove sole authorship or revoke previously granted permissions. Preserve dated Git history and backups. If you need a specific licensing policy or signed release process, decide that separately; do not assume attribution headers provide those protections.

## Maintaining the signatures

There is no built-in Git command to insert attribution headers. The included script adds a consistent header to important app, website, desktop, Android and project-script source files. It is repeatable and skips generated UI components, dependencies, bundled assets and JSON files. It does not change existing licenses.

```bash
node scripts/add-project-signatures.mjs
node scripts/add-project-signatures.mjs --check
```

Root and desktop package metadata also identify the canonical repository. Do not blanket-replace historical provenance URLs: they record the actual origins of previous source material.

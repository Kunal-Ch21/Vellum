# Deploying Vellum to Vercel

## Commit identity

The original prepared commit used the generic author `Vellum Studio`. The corrected source history attributes the initial commit and subsequent deployment changes to:

```text
KUNAL CHERALA
227319667+Kunal-Ch21@users.noreply.github.com
```

This uses the public ID and login for the Kunal-Ch21 account with GitHub's private no-reply email convention. No personal email address is required.

Set the same repository-local identity on your computer before creating more commits:

```sh
git config user.name "KUNAL CHERALA"
git config user.email "227319667+Kunal-Ch21@users.noreply.github.com"
git log --format="%h %an <%ae>" -5
```

Changing Git configuration only affects future commits. The corrected bundle also rewrites the original prepared commit. Nothing has been pushed from Arena because GitHub credentials are unavailable here.

If the remote is still empty, clone the corrected bundle and push:

```sh
git clone Vellum-corrected.git.bundle Vellum-fixed
cd Vellum-fixed
git remote set-url origin https://github.com/Kunal-Ch21/Vellum.git
git config user.name "KUNAL CHERALA"
git config user.email "227319667+Kunal-Ch21@users.noreply.github.com"
git push -u origin main
```

If the old history is already published, a normal push of rewritten history will be rejected. Do not use a blind force push or overwrite other people's changes. Compare `git log --all --oneline` with the remote first. A targeted, lease-protected history replacement is appropriate only when the remote contains solely your old generated history. Contributor displays can take time to refresh after corrected history is published.

## Recommended deployment: static web/PWA

Vellum intentionally uses `output: 'export'` in `next.config.mjs`. It is built with Next.js, but this deployment serves the generated **static `out/` folder**. This also preserves the postbuild-generated OTA manifest exactly as built.

The included `vercel.json` sets:

| Setting | Value |
| --- | --- |
| Framework preset | Other (`framework: null`) |
| Install command | `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci --no-audit --no-fund` |
| Build command | `npm run build` |
| Output directory | `out` |
| Node.js | Use 22.x |

The full `npm run build` command matters: it also executes `postbuild` to generate the version manifest. Do not replace it with bare `next build`.

### Dashboard steps

1. Push the corrected code to `Kunal-Ch21/Vellum`.
2. Sign in to Vercel and choose **Add New → Project**.
3. Import `Kunal-Ch21/Vellum`. Authorize access to this repository if prompted.
4. Set **Root Directory** to the folder containing `package.json` and `vercel.json`. If the repository has the project files at its root, leave the root directory at the repository root. If you uploaded a containing `vellum/` directory, select that subdirectory instead.
5. Confirm the settings above. The project uses the **Other** preset on purpose, not the managed Next.js preset. Choose Node.js 22.x in project settings.
6. Choose **Deploy**. No application secrets or database environment variables are needed.
7. Use the generated HTTPS URL. Later pushes to the production branch create new deployments.

The install command skips the Electron executable download; Electron is not needed for the web build. Windows packaging remains a separate workflow.

### CLI alternative

From the project root, on a computer authenticated to Vercel:

```sh
npx vercel login
npx vercel --prod
```

When linking the project, keep the configuration from `vercel.json` and choose the correct root directory. The CLI publishes the static web/PWA, not a Windows installer.

### Verify after deployment

- `/` opens the notes studio.
- `/installer-preview/` opens the browser-only setup design preview.
- `/manifest.json` and `/sw.js` return successfully.
- `/app/version` and `/app/version/index.json` return the generated version manifest.
- After the first production cache warmup, reload the app with the browser offline.
- Deploy a subsequent change on the same production origin to exercise the update banner.

The configuration routes `/app/version` to its JSON file and sends revalidation headers for the service worker and update manifest. Do not add a blanket SPA rewrite to `/index.html`: doing so can turn missing asset requests into HTML responses and break hash verification.

If Vercel's Deployment Protection is enabled on a preview deployment, authenticate to that deployment before testing offline caching. The public production URL is simpler for installation and update testing.

## Important boundaries

- Vercel deploys the browser/Android PWA, **not** Electron or the NSIS `.exe`.
- Notes live in IndexedDB for each browser, device, and origin. Moving from localhost or an Arena preview to Vercel does not transfer notes automatically. Export `.vlm` backups and import them on the new origin.
- The browser registers the service worker only in production. `npm run dev` deliberately does not provide offline caching.
- Deploying to Vercel does not configure cloud note synchronization or shared storage.
- No deployment has been created from this workspace; deployment requires your authenticated account.

References: [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build), [Vercel project configuration](https://vercel.com/docs/project-configuration/vercel-json), [GitHub commit email addresses](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

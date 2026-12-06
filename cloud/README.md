# Sarv’s cloud birthday studio

The approved birthday page is served by a dedicated Cloudflare Worker. Photos, music and edits save to a dedicated R2 bucket, so a private studio link opens the same draft on another device. The original GitHub Pages studio remains available for recovering its browser-local draft and exporting it for import here.

- Worker: `sarv-birthday`; origin `https://sarv-birthday.lighthouse19718.workers.dev`.
- Verification Worker: `sarv-birthday-check`, same bucket with a separate `verification/` prefix.
- R2 bucket: `sarv-birthday-studio`; production prefix `sarv/`.
- `/studio#key=…`: editor link. `/gift#key=…`: read-only gift link, available after explicitly publishing a snapshot. The gift stays unchanged while Sarv keeps editing, until she updates it.
- Secrets and private links: **private** `Sync-Sun-Suu/10718`, `Projects/Codex.md`, “Sarv Birthday Studio — 2026-12-06”. They are never included in this public repository. The existing account deployment token is reused; this app has separate access keys and session secrets.

## Data protection

Media files are addressed by SHA-256 and checked after upload. Every saved state gets an immutable revision before the current state changes. R2 conditional writes prevent stale devices from overwriting newer saves. If another device saves first, the current browser keeps its own pending copy and offers a download before reloading. Failed network requests keep pending edits in IndexedDB; reconnect retries. A failed initial load does not initialize an empty remote draft. The save status is shown at the top of the studio, in its cloud section, and on the page footer.

The API returns its concurrency version in JSON. Cloudflare can remove an ETag during compression; relying on that response header caused false conflicts in the first live test and was corrected before production.

“Earlier versions” opens a saved version for review and explicit import; importing creates another revision. Media is retained with earlier versions. JSON, editable HTML and gift HTML keep their files embedded and work independently of this cloud service. Exported HTML disables the cloud connection and retains the original local-saving instructions. Imports accept the original studio’s downloaded JSON/HTML.

Editor and viewer use separate HttpOnly cookies. Viewer access cannot read private drafts, history, edit links or unpublished media. All writes require the same origin. The gift is an explicit frozen copy; draft changes are never silently published. No private media is written to GitHub.

## Build, test and deploy

The build uses the repository’s unchanged `axiom-birthday.html` (approved baseline `378508f`) plus `client.js`. It preserves the original styles, media, animation and playback code. Changes are confined to cloud saving, authentication and the studio’s save controls.

```sh
python cloud/build.py
node --test cloud/tests/api.test.mjs
```

Set `SARV_VAULT_FILE` to the local copy of private `Projects/Codex.md` and `SARV_KEYS_FILE` to the protected JSON populated from that vault (`edit`, `view`, `session`, `test_edit`, `test_view`, `test_session`). Do not generate replacement keys for routine deployment.

```sh
python cloud/deploy.py --test --app
node cloud/tests/browser.cjs
python cloud/deploy.py --app
```

The browser test uses the verification worker only. It checks actual media upload, independent browser reload, concurrent edit protection, offline retry, viewer permissions, frozen publication, history restoration and portable HTML. Chromium must trust the environment’s proxy CA; keep TLS verification enabled. It does not inspect Sarv’s personal device or recover files from it.

Each worker reads its own `PREFIX + app/index.html`, so a staging upload does not change production. App source can be restored from a Git commit and redeployed without replacing the R2 data or keys. To restore data, use a stored revision through the studio. Do not reset/delete the bucket.

## Original browser-local data

This service cannot read a different website’s browser storage. If Sarv’s old draft or downloaded backup survives, use the old studio’s “Save studio data” and the new studio’s “Load studio data.” All imported media is uploaded and versioned here. Building the API is not evidence that the previously missing uploads have been recovered.

## Deployment verification — 2026-12-06

Production is live. `production-verification.json` records the deployed HTML hash and an actual save followed by exact restoration in an independent Chromium browser context. `verification.json` records the broader staging tests above. Phone and tablet screenshots were visually reviewed. The approved original HTML remains byte-for-byte unchanged. These checks did not recover Sarv’s previously missing browser-local uploads or test her iOS device.

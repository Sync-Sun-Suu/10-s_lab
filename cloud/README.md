# Sarv’s cloud birthday studio

The approved birthday card is served by a dedicated Cloudflare Worker. Photos, music and edits save to a dedicated R2 bucket. Sarv receives a private editor link; Axiom receives a separate read-only gift link after Sarv publishes a snapshot.

## Current deployment — dedicated birthday-card credential

- Production Worker: `sarv-birthday-card`, prefix `sarv/`.
- Verification Worker: `sarv-birthday-card-check`, prefix `verification/`.
- Dedicated bucket: `sarv-birthday-card-20261206`.
- Account and public suffix must match the explicit values checked by `cf_admin.py`.
- Management credential: the newly issued `birthday-card` token, supplied through `SARV_TOKEN_FILE`. No shared management token or S3 credentials are loaded.
- Six app credentials and private links are in private `Sync-Sun-Suu/10718`, `Projects/Codex.md`, section “Sarv Birthday Card — 2026-12-06 再構築用アプリ鍵”. They never belong in this public repository. Routine deployment restores these same keys.
- Older `sarv-birthday` resources were left unchanged. They are not the current deployment target.

## Preservation and access

The card design, animation and embedded media retain the approved baseline. The December 9 update adds an **Add song** button in Studio → Your songs and removes the fixed 20-track requirement. Existing tracks remain in order; each click appends a blank disc and opens its editor. Added tracks persist in cloud saves, portable JSON/HTML, and published gifts. There is no 30-song cap; the existing overall file/save size limits still apply.

After editing, **Create / update gift link** updates the shared gift snapshot. The private studio link remains editable for later additions.

Each save writes an immutable revision before updating the current draft. Conditional writes reject stale-device overwrites. Failed requests retain pending edits locally and retry after reconnection. A failed initial load does not initialize an empty remote draft. Earlier versions can be reviewed and explicitly restored.

Editor and viewer use separate HttpOnly sessions. Viewer access cannot read drafts, history or unpublished media and cannot write. Publishing creates a frozen gift; later edits remain private until republished. JSON, editable HTML and gift HTML embed media for independent use. Only seven displayed letter photos enter gifts; the editable backup retains legacy spare slots.

Version history is in the same bucket, not a separate backup service. Portable downloads provide independent copies. No private media is committed to GitHub.

## Build and deployment

```sh
python cloud/build.py
node --test cloud/tests/api.test.mjs
python cloud/tests/deploy-guard.py
```

Set `SARV_ACCOUNT_ID`, `SARV_ACCOUNT_NAME`, `SARV_SUBDOMAIN`, `SARV_TOKEN_FILE` and `SARV_KEYS_FILE` explicitly. Keep credential files outside this checkout with mode 0600. To restore app keys, set `SARV_VAULT_FILE` to the private Codex record and run `python cloud/keys_from_vault.py`. This reads only the current app-key section and refuses to replace mismatched local keys.

```sh
python cloud/deploy.py --test --bucket --app
# Test the dedicated verification origin before deploying production.
python cloud/deploy.py --app
```

The management token performs Worker deployment and R2 REST object upload directly. No S3 credential is needed. App uploads are separated by prefix. Redeployment replaces code and the app HTML, retaining data and credentials. Do not reset or delete the bucket.

## Verification

Set `SARV_TEST_ORIGIN` and `SARV_PRODUCTION_ORIGIN` explicitly. The browser tests write only to verification, except the separate initial production save check. `all-fields.cjs` restores its verification draft/gift and checks that production stayed unchanged. `storage-audit.py` is read-only and compares remote code, bindings, all six app credentials, saved revisions and media hashes.

```sh
node cloud/tests/browser.cjs
node cloud/tests/all-fields.cjs
node cloud/tests/songs.cjs
python cloud/tests/storage-audit.py
```

Chromium must trust the execution environment proxy CA. If its certificate store cannot be updated, `SARV_PROXY_CA_SPKI` can name the SHA-256 public-key pin of that known CA for this test process. Tests do not globally disable HTTPS verification. Reports are stored in the rebuild verification JSON files; earlier reports describe the previous deployment and remain historical.

These are independent Chromium contexts at phone/tablet widths, not a test on Sarv’s physical iPhone. The service cannot read another origin’s browser storage. If the old draft or downloaded backup survives, export it from the old studio and import it through “Load studio data”. Rebuilding the API does not itself recover previously missing uploads.

## Rebuild verification results — 2026-12-06

`rebuild-browser-verification.json`, `rebuild-production-verification.json`, `rebuild-all-fields-verification.json` and `rebuild-storage-verification.json` describe this deployment. Initial production content was saved and restored exactly in a second browser; the 20-track/all-field audit then left production unchanged. Deployed module/app bytes, six app keys, current state, all revisions and referenced media matched the private records and local source. Direct public R2 access is disabled; completed saved files have no expiration rule. Production gift publication is left for Sarv after editing.

The original unprefixed verification JSON files describe the earlier deployment, not this rebuild.

## Song addition verification — 2026-12-09

`songs-verification.json` records real Add song clicks from 20 to 32 tracks, exact cloud recovery in another browser, downloaded JSON/editable HTML/gift HTML, an offline 33rd song surviving reload, and imports between different track counts. Existing tracks and other content remain unchanged. Verification draft/gift contents are restored afterward. `songs-production-verification.json` records the production code update with the saved draft and published gift unchanged.

The server is deployed before the app HTML, so the new Add song interface is served only after the API supports variable track counts. Existing 20-track files remain compatible.

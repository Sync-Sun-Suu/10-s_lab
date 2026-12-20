// Read-only identity check, then validate the exact IPA before any explicit upload.
import { createPrivateKey, sign } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const bundle = 'app.tenfold.personal';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export async function confirmApp({ key, kid, issuer, id }, request = fetch) {
  if (!/^[A-Z0-9]{10}$/.test(kid) || !/^[0-9a-f-]{36}$/i.test(issuer) ||
      !/^[1-9]\d{5,14}$/.test(id)) throw Error('Apple identifiers');
  const path = '/v1/apps/' + id;
  const now = Math.floor(Date.now() / 1000);
  const data = encode({ alg: 'ES256', kid, typ: 'JWT' }) + '.' +
    encode({ iss: issuer, aud: 'appstoreconnect-v1', iat: now - 5, exp: now + 120,
             scope: ['GET ' + path] });
  const privateKey = createPrivateKey(key);
  if (privateKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1') throw Error('Expected P-256');
  const sig = sign('sha256', Buffer.from(data), { key: privateKey, dsaEncoding: 'ieee-p1363' });
  const res = await request('https://api.appstoreconnect.apple.com' + path, {
    headers: { authorization: 'Bearer ' + data + '.' + sig.toString('base64url') },
    redirect: 'error', signal: AbortSignal.timeout(20000),
  });
  if (res.status !== 200) throw Error('Apple lookup');
  const { data: app } = await res.json();
  if (app?.type !== 'apps' || app.id !== id || app.attributes?.bundleId !== bundle)
    throw Error('Unexpected app');
}

export async function deliver(mode, credentials, lookup, invoke) {
  if (!['validate', 'upload'].includes(mode)) throw Error('Invalid mode');
  await lookup(credentials);
  await invoke('--validate-app');
  if (mode === 'upload') await invoke('--upload-app');
}

async function main() {
  const env = process.env;
  const mode = process.argv[2];
  if (process.platform !== 'darwin' || env.RUNNER_ENVIRONMENT !== 'github-hosted' ||
      env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || env.GITHUB_REF !== 'refs/heads/main' ||
      env.GITHUB_RUN_ATTEMPT !== '1') throw Error('Invalid dispatch');
  const credentials = { key: env.TENFOLD_P8, kid: env.TENFOLD_KEY_ID,
                        issuer: env.TENFOLD_ISSUER_ID, id: env.TENFOLD_APP_ID };
  for (const name of Object.keys(env)) if (name.startsWith('TENFOLD_')) delete env[name];
  const dir = mkdtempSync(join(env.RUNNER_TEMP, 'asc-'));
  try {
    console.log('Confirming Tenfold in App Store Connect');
    await deliver(mode, credentials, confirmApp, action => {
      const { kid, issuer, key } = credentials;
      if (action === '--validate-app')
        writeFileSync(join(dir, 'AuthKey_' + kid + '.p8'), key, { mode: 0o600, flag: 'wx' });
      console.log('Apple: ' + action);
      execFileSync('xcrun', ['altool', action, '-t', 'ios', '-f', join(env.RUNNER_TEMP, 'Tenfold.ipa'),
        '--apiKey', kid, '--apiIssuer', issuer], {
        env: { ...env, API_PRIVATE_KEYS_DIR: dir }, stdio: 'ignore', timeout: 600000,
      });
    });
    console.log(mode === 'upload' ? 'Upload returned success; processing pending.' :
                                   'Validation only; no upload.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => { console.error('Delivery stopped during the indicated phase.'); process.exitCode = 1; });

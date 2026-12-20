import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { confirmApp, deliver } from './deliver.mjs';

const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const creds = { key: privateKey.export({ format: 'pem', type: 'pkcs8' }), kid: 'TEST123456',
  issuer: '11111111-1111-1111-1111-111111111111', id: '1234567890' };

test('identity check uses a narrow short-lived ES256 token', async () => {
  await confirmApp(creds, async (url, options) => {
    assert.equal(url, 'https://api.appstoreconnect.apple.com/v1/apps/' + creds.id);
    assert.equal(options.redirect, 'error');
    const [header, data, sig] = options.headers.authorization.slice(7).split('.');
    const claims = JSON.parse(Buffer.from(data, 'base64url'));
    assert.deepEqual(claims.scope, ['GET /v1/apps/' + creds.id]);
    assert.equal(claims.aud, 'appstoreconnect-v1');
    assert.ok(claims.exp - claims.iat <= 130);
    assert.ok(verify('sha256', Buffer.from(header + '.' + data),
      { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url')));
    return { status: 200, json: async () => ({ data: { type: 'apps', id: creds.id,
      attributes: { bundleId: 'app.tenfold.personal' } } }) };
  });
});

test('no delivery after Apple rejection, wrong app or failed validation', async () => {
  const calls = [];
  for (const [status, id, bundleId] of [[401], [200, '9999999999', 'app.tenfold.personal'],
                                      [200, creds.id, 'other']]) {
    const lookup = c => confirmApp(c, async () => ({ status,
      json: async () => ({ data: { type: 'apps', id, attributes: { bundleId } } }) }));
    await assert.rejects(deliver('upload', creds, lookup, arg => calls.push(arg)));
  }
  assert.deepEqual(calls, []);
  await assert.rejects(deliver('upload', creds, () => {}, arg => {
    calls.push(arg); throw Error('failed validation');
  }));
  assert.deepEqual(calls, ['--validate-app']);
});

test('only explicit upload sends after validation', async () => {
  const calls = [];
  const simulate = mode => deliver(mode, creds, () => calls.push('lookup'), arg => calls.push(arg));
  await assert.rejects(simulate('checks'));
  await assert.rejects(simulate('sign'));
  await simulate('validate');
  assert.deepEqual(calls, ['lookup', '--validate-app']);
  calls.length = 0;
  await simulate('upload');
  assert.deepEqual(calls, ['lookup', '--validate-app', '--upload-app']);
});

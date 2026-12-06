"""Use only the explicitly supplied birthday-card credential, never a shared vault."""
import os, json, urllib.request, urllib.error
from pathlib import Path
account = os.environ['SARV_ACCOUNT_ID']
if len(account) != 32 or any(c not in '0123456789abcdef' for c in account):
    raise SystemExit('Invalid SARV_ACCOUNT_ID')
token = Path(os.environ['SARV_TOKEN_FILE']).read_text().strip()
base = 'https://api.cloudflare.com/client/v4/accounts/' + account

def call(path, method='GET', data=None, headers=None):
    h = {'Authorization': 'Bearer ' + token, **(headers or {})}
    if isinstance(data, (dict, list)):
        data = json.dumps(data).encode(); h['Content-Type'] = 'application/json'
    req = urllib.request.Request(base + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            body = r.read()
            try: result = json.loads(body)
            except (ValueError, UnicodeDecodeError): result = {'success': True, 'bytes': len(body)}
            return r.status, result
    except urllib.error.HTTPError as e:
        try: result = json.loads(e.read())
        except (ValueError, UnicodeDecodeError): result = {'success': False, 'errors': [{'code': e.code}]}
        return e.code, result

def check_account():
    req = urllib.request.Request('https://api.cloudflare.com/client/v4/accounts', headers={'Authorization':'Bearer '+token})
    with urllib.request.urlopen(req, timeout=30) as r: data = json.load(r)
    matches = [a for a in data.get('result', []) if a['id'] == account]
    if len(matches) != 1 or matches[0]['name'] != os.environ['SARV_ACCOUNT_NAME']:
        raise SystemExit('Account does not match the explicitly selected owner')
    code, data = call('/workers/subdomain')
    if code != 200 or data.get('result', {}).get('subdomain') != os.environ['SARV_SUBDOMAIN']:
        raise SystemExit('Public subdomain does not match the confirmed account')
    return matches[0]['name']

if __name__ == '__main__':
    print('Account and public name verified:', check_account())

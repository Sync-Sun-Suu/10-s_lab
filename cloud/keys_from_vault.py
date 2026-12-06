"""Restore existing app credentials from the private GitHub vault; never rotate."""
import json
import os
import re
from pathlib import Path

vault = Path(os.environ['SARV_VAULT_FILE']).read_text()
section = vault.split('### Sarv Birthday Studio — 2026-12-06 専用API・鍵', 1)[1]
labels = {
    'edit': '編集用鍵', 'view': '閲覧用鍵', 'session': '本番セッション署名秘密',
    'test_edit': '検証編集鍵', 'test_view': '検証閲覧鍵',
    'test_session': '検証セッション署名秘密',
}
keys = {}
for name, label in labels.items():
    match = re.search(re.escape(label) + r'：`([A-Za-z0-9_-]{43})`', section)
    if not match:
        raise SystemExit('Missing or invalid vault entry: ' + label)
    keys[name] = match.group(1)
target = Path(os.environ['SARV_KEYS_FILE'])
if target.exists():
    if json.loads(target.read_text()) != keys:
        raise SystemExit('Existing local keys differ from the vault; nothing was overwritten.')
else:
    target.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w') as output:
        json.dump(keys, output, indent=2)
        output.write('\n')
target.chmod(0o600)
print('All six existing app keys restored/verified; values not printed.')

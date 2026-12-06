"""Wrong account/name/subdomain must fail before deployment can mutate resources."""
import importlib.util, io, json, os, tempfile, unittest
from pathlib import Path
from unittest.mock import patch

class Guard(unittest.TestCase):
 def setUp(self):
  self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
  p=Path(self.temp.name)/'token';p.write_text('test-dedicated-credential')
  self.env=patch.dict(os.environ,{'SARV_ACCOUNT_ID':'a'*32,'SARV_ACCOUNT_NAME':'selected account','SARV_SUBDOMAIN':'selected-subdomain','SARV_TOKEN_FILE':str(p)})
  self.env.start();self.addCleanup(self.env.stop)
  spec=importlib.util.spec_from_file_location('tested_cf_admin',Path(__file__).resolve().parents[1]/'cf_admin.py')
  self.mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(self.mod)
 def run_check(self, account_id='a'*32, name='selected account', subdomain='selected-subdomain'):
  payload={'result':[{'id':account_id,'name':name}]}
  with patch.object(self.mod.urllib.request,'urlopen',return_value=io.BytesIO(json.dumps(payload).encode())),patch.object(self.mod,'call',return_value=(200,{'result':{'subdomain':subdomain}})) as api:
   result=self.mod.check_account()
   api.assert_called_once_with('/workers/subdomain')
   return result
 def test_selected_account(self):self.assertEqual(self.run_check(),'selected account')
 def test_wrong_account(self):
  with self.assertRaises(SystemExit):self.run_check(account_id='b'*32)
 def test_wrong_owner_name(self):
  with self.assertRaises(SystemExit):self.run_check(name='another owner')
 def test_wrong_public_suffix(self):
  with self.assertRaises(SystemExit):self.run_check(subdomain='another-subdomain')

if __name__=='__main__':unittest.main()

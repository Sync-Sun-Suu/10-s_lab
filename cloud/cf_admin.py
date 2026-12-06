import os,re,json,urllib.request,urllib.error
from pathlib import Path
vault=Path(os.environ['SARV_VAULT_FILE']).read_text()
account=re.search(r'Cloudflare Account ID：`([^`]+)`',vault).group(1)
token=re.search(r'APIトークンの値：`([^`]+)`',vault).group(1)
base='https://api.cloudflare.com/client/v4/accounts/'+account
def call(path,method='GET',data=None,headers=None):
 h={'Authorization':'Bearer '+token,**(headers or {})}
 if isinstance(data,(dict,list)):data=json.dumps(data).encode();h['Content-Type']='application/json'
 req=urllib.request.Request(base+path,data=data,headers=h,method=method)
 try:
  with urllib.request.urlopen(req,timeout=60) as r:return r.status,json.load(r)
 except urllib.error.HTTPError as e:return e.code,json.load(e)
if __name__=='__main__':
 for path in ['/tokens/verify','/workers/scripts','/r2/buckets','/workers/subdomain']:
  code,data=call(path);result=data.get('result')
  if path=='/workers/scripts':result=[x.get('id') for x in result or []]
  elif path=='/r2/buckets':result=[x.get('name') for x in (result or {}).get('buckets',[])]
  elif path=='/tokens/verify':result={k:(result or {}).get(k) for k in ['status','expires_on']}
  print(json.dumps({'path':path,'status':code,'success':data.get('success'),'result':result,'errors':data.get('errors')},ensure_ascii=False))

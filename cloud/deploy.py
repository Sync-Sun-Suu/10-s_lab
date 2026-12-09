import os,sys,json,secrets,hashlib
from pathlib import Path
from cf_admin import call,check_account
root=Path(__file__).resolve().parent
keyfile=Path(os.environ['SARV_KEYS_FILE'])
if not keyfile.exists() and '--init' not in sys.argv:raise SystemExit('Read the existing keys from the private Codex vault before deploying.')
if not keyfile.exists():
 with os.fdopen(os.open(keyfile,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),'w') as f:
  json.dump({k:secrets.token_urlsafe(32) for k in ['edit','view','session','test_edit','test_view','test_session']},f,indent=2)
keys=json.loads(keyfile.read_text())
bucket='sarv-birthday-card-20261206'

def upload_object(name,content,contenttype):
 from urllib.parse import quote
 code,result=call('/r2/buckets/'+bucket+'/objects/'+quote(name,safe=''), 'PUT',content,{'Content-Type':contenttype})
 if code not in (200,201) or result.get('success') is False:raise SystemExit('App upload failed: '+str(code)+' '+str(result.get('errors')))
 print('App upload:',code,len(content),'bytes')

def deploy(test):
 name='sarv-birthday-card-check' if test else 'sarv-birthday-card';prefix='verification/' if test else 'sarv/'
 ek=keys['test_edit' if test else 'edit'];vk=keys['test_view' if test else 'view'];sk=keys['test_session' if test else 'session']
 bindings=[{'type':'r2_bucket','name':'BUCKET','bucket_name':bucket},{'type':'plain_text','name':'PREFIX','text':prefix}]
 for namekey,value in {'EDIT_KEY':ek,'VIEW_KEY':vk,'EDIT_KEY_HASH':hashlib.sha256(ek.encode()).hexdigest(),'VIEW_KEY_HASH':hashlib.sha256(vk.encode()).hexdigest(),'SESSION_SECRET':sk}.items():bindings.append({'type':'secret_text','name':namekey,'text':value})
 metadata={'main_module':'worker.mjs','compatibility_date':'2026-12-01','bindings':bindings}
 boundary='sarv'+secrets.token_hex(12)
 def part(field,filename,ctype,data):return ('--'+boundary+'\r\nContent-Disposition: form-data; name="'+field+'"'+('; filename="'+filename+'"' if filename else '')+'\r\nContent-Type: '+ctype+'\r\n\r\n').encode()+data+b'\r\n'
 body=part('metadata',None,'application/json',json.dumps(metadata).encode())+part('worker.mjs','worker.mjs','application/javascript+module',(root/'worker.mjs').read_bytes())+('--'+boundary+'--\r\n').encode()
 code,result=call('/workers/scripts/'+name,'PUT',body,{'Content-Type':'multipart/form-data; boundary='+boundary})
 print('Worker deployment:',name,code,result.get('success'),result.get('errors'))
 if not result.get('success'):sys.exit(1)
 code,result=call('/workers/scripts/'+name+'/subdomain','POST',{'enabled':True,'previews_enabled':False})
 if code != 200 or not result.get('success'):raise SystemExit('Endpoint activation failed')
 print('Endpoint:',code,result.get('success'),'https://'+name+'.'+os.environ['SARV_SUBDOMAIN']+'.workers.dev')
if __name__=='__main__':
 check_account()
 if '--bucket' in sys.argv:
  code,result=call('/r2/buckets/'+bucket)
  if code==404:code,result=call('/r2/buckets','POST',{'name':bucket})
  if not result.get('success'):raise SystemExit('Bucket preparation failed: '+str(result.get('errors')))
  print('Dedicated bucket ready:',bucket)
 deploy('--test' in sys.argv)
 if '--app' in sys.argv:upload_object(('verification/' if '--test' in sys.argv else 'sarv/')+'app/index.html',(root/'dist/index.html').read_bytes(),'text/html; charset=utf-8')

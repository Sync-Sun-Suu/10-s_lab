import os,sys,json,secrets,hashlib,hmac,datetime,urllib.request,urllib.error
from pathlib import Path
from cf_admin import call,account,vault,base
import re
root=Path(__file__).resolve().parent
keyfile=Path(os.environ['SARV_KEYS_FILE'])
if not keyfile.exists() and '--init' not in sys.argv:raise SystemExit('Read the existing keys from the private Codex vault before deploying.')
if not keyfile.exists():
 keyfile.write_text(json.dumps({k:secrets.token_urlsafe(32) for k in ['edit','view','session','test_edit','test_view','test_session']},indent=2));keyfile.chmod(0o600)
keys=json.loads(keyfile.read_text())
bucket='sarv-birthday-studio'

def upload_object(name,content,contenttype):
 access=re.search(r'R2 S3 Access Key ID：`([^`]+)`',vault).group(1)
 secret=re.search(r'R2 S3 Secret Access Key：`([^`]+)`',vault).group(1)
 host=account+'.r2.cloudflarestorage.com';uri='/'+bucket+'/'+name
 now=datetime.datetime.now(datetime.timezone.utc);amz=now.strftime('%Y%m%dT%H%M%SZ');date=now.strftime('%Y%m%d')
 payload=hashlib.sha256(content).hexdigest();headers={'host':host,'x-amz-content-sha256':payload,'x-amz-date':amz}
 signed=';'.join(sorted(headers));canonical='PUT\n'+uri+'\n\n'+''.join(k+':'+headers[k]+'\n' for k in sorted(headers))+'\n'+signed+'\n'+payload
 scope=date+'/auto/s3/aws4_request';to_sign='AWS4-HMAC-SHA256\n'+amz+'\n'+scope+'\n'+hashlib.sha256(canonical.encode()).hexdigest()
 sign=lambda k,msg:hmac.new(k,msg.encode(),hashlib.sha256).digest()
 k=sign(('AWS4'+secret).encode(),date)
 for part in ['auto','s3','aws4_request']:k=sign(k,part)
 signature=hmac.new(k,to_sign.encode(),hashlib.sha256).hexdigest()
 headers['Authorization']='AWS4-HMAC-SHA256 Credential='+access+'/'+scope+', SignedHeaders='+signed+', Signature='+signature;headers['Content-Type']=contenttype
 req=urllib.request.Request('https://'+host+uri,data=content,headers=headers,method='PUT')
 with urllib.request.urlopen(req,timeout=90) as r:print('App upload:',r.status,len(content),'bytes')

def deploy(test):
 name='sarv-birthday-check' if test else 'sarv-birthday';prefix='verification/' if test else 'sarv/'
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
 print('Endpoint:',code,result.get('success'),'https://'+name+'.lighthouse19718.workers.dev')
if __name__=='__main__':
 if '--bucket' in sys.argv:
  code,result=call('/r2/buckets','POST',{'name':bucket});print('Dedicated bucket:',code,result.get('success'),result.get('errors'))
 if '--app' in sys.argv:upload_object(('verification/' if '--test' in sys.argv else 'sarv/')+'app/index.html',(root/'dist/index.html').read_bytes(),'text/html; charset=utf-8')
 deploy('--test' in sys.argv)

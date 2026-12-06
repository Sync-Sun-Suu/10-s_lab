"""Read-only audit. Credentials/data remain outside the public repository."""
import os, sys, re, json, hashlib, hmac, base64, datetime, subprocess
import urllib.request, urllib.parse, urllib.error, xml.etree.ElementTree as ET
from pathlib import Path
from email.parser import BytesParser
from email import policy
ROOT=Path(__file__).resolve().parents[2]
RECORDS=Path(os.environ['SARV_VAULT_FILE']).resolve().parents[1]
OUT=Path(os.environ.get('SARV_AUDIT_OUTPUT','/workspace/sarv-audit'));OUT.mkdir(exist_ok=True);OUT.chmod(0o700)
sys.path.insert(0,str(ROOT/'cloud'))
from cf_admin import call, account, token, base, vault
keys=json.loads(Path(os.environ['SARV_KEYS_FILE']).read_text())
section=vault.split('### Sarv Birthday Studio — 2026-12-06 専用API・鍵',1)[1]
labels={'edit':'編集用鍵','view':'閲覧用鍵','session':'本番セッション署名秘密','test_edit':'検証編集鍵','test_view':'検証閲覧鍵','test_session':'検証セッション署名秘密'}
for key,label in labels.items():
    assert re.search(re.escape(label)+r'：`([^`]+)`',section).group(1)==keys[key],label+' mismatch'
access=re.search(r'R2 S3 Access Key ID：`([^`]+)`',vault).group(1)
secret=re.search(r'R2 S3 Secret Access Key：`([^`]+)`',vault).group(1)
sha=lambda b:hashlib.sha256(b).hexdigest()
report={'time':datetime.datetime.now(datetime.timezone.utc).isoformat(),'mode':'read-only production audit','checks':{},'workers':{},'storage':{}}
report['checks']['vault_all_six_app_keys_match']=True
report['checks']['existing_management_credentials_unchanged']=subprocess.check_output(['git','show','898db8f:Projects/Codex.md'],cwd=RECORDS).decode().split('### Sarv Birthday Studio')[0].rstrip()==vault.split('### Sarv Birthday Studio')[0].rstrip()

def request(url,method='GET',data=None,headers=None):
    req=urllib.request.Request(url,data=data,headers={'User-Agent':'Mozilla/5.0',**(headers or {})},method=method)
    try:
        with urllib.request.urlopen(req,timeout=60) as r:return r.status,dict(r.headers),r.read()
    except urllib.error.HTTPError as e:return e.code,dict(e.headers),e.read()

def s3(path='',query=None):
    host=account+'.r2.cloudflarestorage.com'
    uri='/sarv-birthday-studio/'+urllib.parse.quote(path,safe='/~')
    query='&'.join(urllib.parse.quote(k,safe='~')+'='+urllib.parse.quote(v,safe='~') for k,v in sorted((query or {}).items()))
    now=datetime.datetime.now(datetime.timezone.utc);date=now.strftime('%Y%m%d');amz=now.strftime('%Y%m%dT%H%M%SZ')
    headers={'host':host,'x-amz-content-sha256':sha(b''),'x-amz-date':amz}
    signed=';'.join(sorted(headers));canonical='GET\n'+uri+'\n'+query+'\n'+''.join(k+':'+headers[k]+'\n' for k in sorted(headers))+'\n'+signed+'\n'+sha(b'')
    scope=date+'/auto/s3/aws4_request';message='AWS4-HMAC-SHA256\n'+amz+'\n'+scope+'\n'+sha(canonical.encode())
    k=('AWS4'+secret).encode()
    for part in [date,'auto','s3','aws4_request']:k=hmac.new(k,part.encode(),hashlib.sha256).digest()
    signature=hmac.new(k,message.encode(),hashlib.sha256).hexdigest()
    headers['Authorization']='AWS4-HMAC-SHA256 Credential='+access+'/'+scope+', SignedHeaders='+signed+', Signature='+signature
    return request('https://'+host+uri+('?' + query if query else ''),headers=headers)

code,verify=call('/tokens/verify');assert code==200 and verify['result']['status']=='active'
report['checks']['management_token_active']=True
local_worker=(ROOT/'cloud/worker.mjs').read_bytes()
for test in [False,True]:
    name='sarv-birthday-check' if test else 'sarv-birthday';prefix='verification/' if test else 'sarv/'
    origin='https://'+name+'.lighthouse19718.workers.dev'
    code,settings=call('/workers/scripts/'+name+'/settings');assert code==200
    settings=settings['result'];bindings=settings['bindings'];b={x['name']:x for x in bindings}
    assert b['BUCKET']['bucket_name']=='sarv-birthday-studio' and b['PREFIX']['text']==prefix
    for key in ['EDIT_KEY','VIEW_KEY','EDIT_KEY_HASH','VIEW_KEY_HASH','SESSION_SECRET']:assert b[key]['type']=='secret_text'
    code,headers,body=request(base+'/workers/scripts/'+name,headers={'Authorization':'Bearer '+token});assert code==200
    contenttype=next(v for k,v in headers.items() if k.lower()=='content-type')
    if 'multipart' in contenttype:
        message=BytesParser(policy=policy.default).parsebytes(('Content-Type: '+contenttype+'\r\nMIME-Version: 1.0\r\n\r\n').encode()+body)
        modules=[p.get_payload(decode=True) for p in message.iter_parts() if p.get_filename()=='worker.mjs' or p.get_param('name',header='content-disposition')=='worker.mjs']
        assert len(modules)==1;body=modules[0]
    matches=body==local_worker
    cookies={}
    for role in ['edit','view']:
        keyname=('test_' if test else '')+role
        code,h,_=request(origin+'/api/session','POST',json.dumps({'token':keys[keyname]}).encode(),{'Origin':origin,'Content-Type':'application/json'})
        assert code==200
        raw=next(v for k,v in h.items() if k.lower()=='set-cookie');cookie=raw.split(';')[0];cookies[role]=cookie
        expires,sig=cookie.split('=',1)[1].split('.')
        expected=base64.urlsafe_b64encode(hmac.new(keys['test_session' if test else 'session'].encode(),(role+'.'+expires).encode(),hashlib.sha256).digest()).decode().rstrip('=')
        assert hmac.compare_digest(sig,expected)
    code,h,app=request(origin+'/studio');assert code==200
    (OUT/(name+'-app.html')).write_bytes(app)
    code,_,current=request(origin+'/api/state',headers={'Cookie':cookies['edit']});assert code==200
    (OUT/(name+'-state.json')).write_bytes(current)
    report['workers'][name]={'bindings_correct':True,'all_access_keys_and_session_signature_valid':True,'worker_matches_repository':matches,'worker_sha256':sha(body),'app_sha256':sha(app),'app_bytes':len(app)}
    assert request(origin+'/api/state')[0]==401
    assert request(origin+'/api/state',headers={'Cookie':cookies['view']})[0]==403
    assert request(origin+'/api/versions',headers={'Cookie':cookies['view']})[0]==403
    gift_status=request(origin+'/api/gift',headers={'Cookie':cookies['view']})[0]
    report['workers'][name]['gift_status']=gift_status
    if not test:assert app==(ROOT/'cloud/dist/index.html').read_bytes()
    objects=[];cursor=None
    while True:
        query={'list-type':'2','prefix':prefix}
        if cursor:query['continuation-token']=cursor
        status,_,result=s3(query=query);assert status==200
        xml=ET.fromstring(result);ns={'s':'http://s3.amazonaws.com/doc/2006-03-01/'}
        objects.extend(x.find('s:Key',ns).text for x in xml.findall('s:Contents',ns))
        if xml.findtext('s:IsTruncated','false',ns)!='true':break
        cursor=xml.findtext('s:NextContinuationToken',None,ns)
    blobs={};manifests=[]
    for path in objects:
        if path.endswith('.json') or '/assets/' in path:
            status,h,body=s3(path);assert status==200
            if '/assets/' in path:assert sha(body)==path.rsplit('/',1)[1]
            blobs[path]=body
            if path.endswith('.json'):manifests.append((path,json.loads(body)))
    refs=set()
    def visit(v):
        if isinstance(v,dict):
            if '$asset' in v:refs.add(v['$asset']);assert prefix+'assets/'+v['$asset'] in blobs
            else:
                for child in v.values():visit(child)
        elif isinstance(v,list):
            for child in v:visit(child)
    for path,m in manifests:visit(m['state'])
    live=json.loads(current);stored=json.loads(blobs[prefix+'current.json']);assert live['state']==stored['state'] and live['revision']==stored['revision']
    assert stored==json.loads(blobs[prefix+'revisions/'+stored['revision']+'.json'])
    report['storage'][prefix]={'objects':len(objects),'manifests':len(manifests),'media':sum('/assets/' in x for x in objects),'referenced_media':len(refs),'all_media_hashes_match':True,'all_manifest_references_exist':True,'api_matches_r2':True,'current_matches_immutable_revision':True}
    if not test:
        def unpack(v):
            if isinstance(v,dict) and '$asset' in v:return 'data:'+v['type']+';base64,'+base64.b64encode(blobs[prefix+'assets/'+v['$asset']]).decode()
            if isinstance(v,dict):return {k:unpack(c) for k,c in v.items()}
            if isinstance(v,list):return [unpack(c) for c in v]
            return v
        (OUT/'production-unpacked.json').write_text(json.dumps(unpack(stored['state'])))
    print(name+': keys, settings, current state, revisions and media verified',flush=True)

for p in OUT.iterdir():p.chmod(0o600)
original=(ROOT/'axiom-birthday.html').read_bytes()
report['checks']['approved_original_sha256']=sha(original)
assert sha(original)=='5f5b50db8b5000b8a85f6264ee89b41d2142f40a260d9d67c95c08e4edda9484'
public_diff=subprocess.check_output(['git','diff','378508f..HEAD'],cwd=ROOT)
assert all(value.encode() not in public_diff for value in [*keys.values(),token,secret,access])
report['checks']['new_public_commits_contain_no_credentials']=True
report['checks']['production_writes_performed']=False
code,lifecycle=call('/r2/buckets/sarv-birthday-studio/lifecycle');assert code==200
rules=lifecycle['result']['rules'];assert not any(r.get('enabled') and r.get('deleteObjectsTransition') for r in rules)
code,managed=call('/r2/buckets/sarv-birthday-studio/domains/managed');assert code==200 and not managed['result']['enabled']
code,custom=call('/r2/buckets/sarv-birthday-studio/domains/custom');assert code==200 and not custom['result']['domains']
report['checks']['saved_objects_have_no_expiration_rule']=True
report['checks']['r2_direct_public_access_disabled']=True

(OUT/'read-only-verification.json').write_text(json.dumps(report,indent=2)+'\n')
assert all(w['worker_matches_repository'] for w in report['workers'].values()), 'Deployed Worker differs from repository source'
assert report['checks']['existing_management_credentials_unchanged']
print(json.dumps(report,indent=2))

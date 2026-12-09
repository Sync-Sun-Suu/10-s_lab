const b64 = value => btoa(typeof value==='string'?value:String.fromCharCode(...value)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
export async function wakePhone(env,token,fetcher=fetch) {
  if(!token||!env.APNS_PRIVATE_KEY||!env.APNS_KEY_ID||!env.APNS_TEAM_ID||!env.APNS_TOPIC)return {wake:'unconfigured'};
  try {
    const header=b64(JSON.stringify({alg:'ES256',kid:env.APNS_KEY_ID}));
    const claims=b64(JSON.stringify({iss:env.APNS_TEAM_ID,iat:Math.floor(Date.now()/1000)}));
    const pem=env.APNS_PRIVATE_KEY.replace(/-----[^-]+-----|\s/g,'');
    const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),c=>c.charCodeAt(0)),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
    const unsigned=header+'.'+claims;
    const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(unsigned));
    const host=env.APNS_SANDBOX==='true'?'api.sandbox.push.apple.com':'api.push.apple.com';
    const response=await fetcher(`https://${host}/3/device/${token}`,{method:'POST',headers:{authorization:`bearer ${unsigned}.${b64(new Uint8Array(signature))}`,'apns-topic':env.APNS_TOPIC,'apns-push-type':'background','apns-priority':'5','apns-collapse-id':'tenfold-queue','content-type':'application/json'},body:JSON.stringify({aps:{'content-available':1}})});
    return {wake:response.ok?'requested':'failed'};
  }catch{return {wake:'failed'}}
}

import {oauth,challenge,linked,authTransaction} from './oauth.mjs';
import {setupResponse} from './setup.mjs';
import {transition, QueueError, styles, fontSizes, designs} from './queue.mjs';
import {wakePhone} from './push.mjs';
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function authorized(request, secret) {
  if (!secret || secret.length < 32) return false;
  const token = request.headers.get('authorization')?.replace(/^Bearer /,'') || '';
  const digest = async s => new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  const a=await digest(token),b=await digest(secret);let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
const toolDefinitions = [
  {name:'prepare_letter',description:'Save a Tenfold letter, typography, text size and paper design. Choose digital for Japanese and Latin dot lettering or handletter for rounded pen lettering. Coffee and together designs add one or two cups; paperDate optionally prints a date. Choose scribble for untidy handwriting, including Japanese. fontSize is in printer pixels (18 small, 22 regular, 26 large, 30 extra large). Printed letters remain readable in the archive. This does not print.',inputSchema:{type:'object',properties:{id:{type:'string'},title:{type:'string'},body:{type:'string'},signature:{type:'string',maxLength:60,description:'Signature text; use an empty string for no signature. No automatic heart is added.'},style:{type:'string',enum:styles},fontSize:{type:'integer',enum:fontSizes,default:22},design:{type:'string',enum:designs,default:'plain'},paperDate:{type:'string',description:'Optional printed date YYYY-MM-DD; empty string omits date',default:''}},required:['id','title','body','signature','style'],additionalProperties:false}},
  {name:'print_letter',description:'Queue a prepared letter for physical printing on Sumie’s paired printer. Repeating an ID does not make extra copies.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false}},
  {name:'list_letters',description:'Read Tenfold letter states. Sent means bytes sent, not verified paper output.',inputSchema:{type:'object',properties:{},additionalProperties:false}},
  {name:'cancel_letter',description:'Cancel a draft or queued letter before a receiver claims it.',inputSchema:{type:'object',properties:{id:{type:'string'}},required:['id'],additionalProperties:false}}
];
async function readJSON(request) {
  if (Number(request.headers.get('content-length')||0)>16384) throw new QueueError('Request too large',413);
  const reader=request.body?.getReader();if(!reader)throw new QueueError('JSON required');
  const chunks=[];let size=0;
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>16384){await reader.cancel();throw new QueueError('Request too large',413)}chunks.push(value)}
  const all=new Uint8Array(size);let at=0;for(const c of chunks){all.set(c,at);at+=c.length}
  try{return JSON.parse(new TextDecoder().decode(all))}catch{throw new QueueError('Invalid JSON')}
}
export default {
  async fetch(request,env) {
    try {
      const path=new URL(request.url).pathname;
      if(request.method==='GET' && (path==='/setup' || path==='/setup/packet'))return setupResponse(path,env);
      if (path==='/health' && request.method==='GET') return json({service:'Tenfold',version:1});
      if(path.startsWith('/.well-known/') || path.startsWith('/oauth/'))return await oauth(request,env,authorized,readJSON);
      const producer=path==='/mcp', receiver=path.startsWith('/device/');
      if(!producer&&!receiver)return json({error:'Not found'},404);
      if(producer){
        if(!await authorized(request,env.PRODUCER_TOKEN) && !await linked(request,env))return challenge(new URL(request.url).origin);
      }else if(!await authorized(request,env.RECEIVER_TOKEN))return json({error:'Unauthorized'},401);
      if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}});
      const body=await readJSON(request);
      const queue=env.PRINT_QUEUE.get(env.PRINT_QUEUE.idFromName('tenfold'));
      const call=async(action,input={})=>{
        const r=await queue.fetch('https://queue.internal/'+action,{method:'POST',body:JSON.stringify(input)});
        const data=await r.json();if(!r.ok)throw new QueueError(data.error,r.status);return data;
      };
      if(receiver){
        const action=path.slice(8);
        if(!['claim','begin','finish','reject','list','resolve','register'].includes(action))throw new QueueError('Unknown device action',404);
        return json(await call(action,action==='claim'?{claim:crypto.randomUUID()}:body));
      }
      const reply=result=>json({jsonrpc:'2.0',id:body.id,result});
      if(typeof body.method==='string' && body.method.startsWith('notifications/') && !('id' in body))return new Response(null,{status:202});
      if(body.method==='initialize')return reply({protocolVersion:['2025-11-25','2025-06-18','2025-03-26'].includes(body.params?.protocolVersion)?body.params.protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'Tenfold',version:'0.2.0'}});
      if(body.method==='ping')return reply({});
      if(body.method==='tools/list')return reply({tools:toolDefinitions.map(tool=>({
        ...tool,securitySchemes:[{type:'oauth2',scopes:['tenfold']}],
        annotations:{readOnlyHint:tool.name==='list_letters',destructiveHint:['cancel_letter','print_letter'].includes(tool.name),
          openWorldHint:tool.name==='print_letter',idempotentHint:true}
      }))});
      if(body.method==='tools/call'){
        const action={prepare_letter:'prepare',print_letter:'print',list_letters:'list',cancel_letter:'cancel'}[body.params?.name];
        if(!action)return json({jsonrpc:'2.0',id:body.id,error:{code:-32602,message:'Unknown tool'}});
        try{
          let result=await call(action,body.params.arguments||{});
          if(action==='print'&&result.state==='queued'){
            const {token}=await call('push-token');
            result={...result,...await wakePhone(env,token)};
          }
          return reply({content:[{type:'text',text:JSON.stringify(result)}]});
        }
        catch(e){return reply({isError:true,content:[{type:'text',text:e.message}]})}
      }
      return json({jsonrpc:'2.0',id:body.id??null,error:{code:-32601,message:'Method not found'}});
    }catch(e){return json({error:e instanceof QueueError?e.message:'Request failed'},e.status||500)}
  }
};
export class PrintQueue {
  constructor(ctx){this.ctx=ctx}
  async fetch(request){
    try{
      const input=await request.json(),action=new URL(request.url).pathname.slice(1);
      if(action.startsWith('oauth/')){
        const result=await this.ctx.storage.transaction(tx=>authTransaction(tx,action.slice(6),input));
        return json(result);
      }
      if(action==='register'){
        if(!/^[a-f0-9]{32,200}$/.test(input.token||''))throw new QueueError('Invalid push token');
        await this.ctx.storage.put('push-token',input.token);return json({registered:true});
      }
      if(action==='push-token')return json({token:await this.ctx.storage.get('push-token')||null});
      return await this.ctx.storage.transaction(async tx=>{
        const {state,result}=transition(await tx.get('state'),action,input);
        await tx.put('state',state);return json(result);
      });
    }catch(e){return json({error:e instanceof QueueError?e.message:'Queue failed'},e.status||500)}
  }
}

// TrialAgents Fundraise in the Intel app: the database, Stripe, document storage, the viewer's account check and the public
// origin. Copied from TrialAgents Feasibility's adapter; the differences are the files (an optional S3-compatible bucket,
// Postgres otherwise), the viewer page's cookie and the shared HTTP handlers (server/http.mjs) behind the routes.
import {createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {getSql} from '@/db';
import {stripeRequest,stripeMode} from '@/app/lib/stripe';
import {authenticatedUser} from '@/app/lib/auth';
import {sendContactNotification} from '@/app/lib/email';
import {fundraise} from './server/store.mjs';
import {viewer} from './server/view.mjs';
import {stripeBilling} from './server/billing.mjs';
import {portable} from './server/params.mjs';
import {storageFor} from './server/storage.mjs';
import {fundraiseHttp} from './server/http.mjs';
export const FUNDRAISE_ORIGIN='https://fundraise.trialagents.com';
export const fundraiseEnabled=()=>process.env.FUNDRAISE_ENABLED!=='false';

// The keys behind file tickets (and, in part B, workspace_context and panel instances) and behind links and viewer
// sessions. FUNDRAISE_CONTEXT_KEY when set; otherwise derived from a secret the Intel service already has, so the pull
// request needs no new variable and no constant is written in the code. With neither, Fundraise answers 503.
const base=()=>process.env.FUNDRAISE_CONTEXT_KEY?.trim()||process.env.MCP_INTERNAL_SERVICE_TOKEN?.trim()||process.env.DATABASE_URL?.trim()||'';
const derive=(label:string)=>{
  const secret=base();
  if(!secret)throw Object.assign(new Error('Fundraise is not configured'),{status:503});
  return process.env.FUNDRAISE_CONTEXT_KEY?.trim()&&label==='trialagents-fundraise-context'?secret:createHmac('sha256',secret).update(label).digest('base64url');
};
export const contextKey=()=>derive('trialagents-fundraise-context');
const linkSecret=()=>derive('trialagents-fundraise-links');

// getSql() is the client drizzle also wraps (db/index.ts), with pass-through date and JSON serializers: portable() sends
// Fundraise's dates and objects as text (server/params.mjs).
const raw={transaction:async <T>(fn:(q:(s:string,p:unknown[])=>Promise<unknown>)=>Promise<T>)=>getSql().begin(async t=>fn((s,p)=>t.unsafe(s,p as never[])))};
// The routes apply the schema once per process, lazily, under the worker's lock, so a page served before the worker
// thread has started cannot fail on a missing table.
let schema:Promise<void>|null=null;
const ready=()=>schema??=(async()=>{
  const text=await readFile(path.join(process.cwd(),'app/lib/fundraise/server/schema.sql'),'utf8');
  await getSql().begin(async t=>{await t`SELECT pg_advisory_xact_lock(hashtext('fundraise.schema.v1'))`;await t.unsafe(text).simple();});
})().catch(e=>{schema=null;throw e;});
export const db=portable({transaction:async <T>(fn:(q:(s:string,p:unknown[])=>Promise<unknown>)=>Promise<T>)=>{await ready();return raw.transaction(fn);}});

// Documents: a bucket when FUNDRAISE_S3_* is set (read only when present), Postgres otherwise; the backend is kept per file.
let storages:ReturnType<typeof storageFor>|null=null;
const files=()=>storages??=storageFor(db,process.env);

const env=(plan:string,mode:string)=>process.env['FUNDRAISE_'+plan.toUpperCase()+'_PRICE_'+(mode==='live'?'LIVE':'TEST')];
const billing=stripeBilling({stripeRequest,stripeMode,priceId:(mode:string,plan:string)=>env(plan,mode),origin:FUNDRAISE_ORIGIN});
// Personal and Support in the assistants' panels (part B): the person's Intel account record and the support inbox.
type Person={id:string;email:string;firstName?:string;lastName?:string};
const account={
  async read(user:Person){
    const [row]=await getSql()`SELECT email,first_name AS "firstName",last_name AS "lastName",organization FROM users WHERE id=${user.id}`;
    return row??{email:user.email,firstName:user.firstName??'',lastName:user.lastName??'',organization:''};
  },
  async save(user:Person,input:{firstName:string;lastName:string;organization:string}){
    const [row]=await getSql()`UPDATE users SET first_name=${input.firstName},last_name=${input.lastName},organization=${input.organization},updated_at=now() WHERE id=${user.id}
      RETURNING email,first_name AS "firstName",last_name AS "lastName",organization`;
    return row;
  },
  async support(user:Person,message:string){
    const name=[user.firstName,user.lastName].filter(Boolean).join(' ')||user.email;
    await sendContactNotification({name,email:user.email,message:'[TrialAgents Fundraise] '+message,interest:'general',formType:'support',source:'fundraise_app_support',page:FUNDRAISE_ORIGIN+'/#setup/support'});
  },
};
// Stripe is set up by code, as Intel's billing configuration is: once per process, on the first Fundraise request after a
// deploy, in the mode the service runs in, the Premium product and price (by lookup key) and Fundraise's customer portal
// configuration are found or created (server/billing.mjs setup()). It runs beside the request, never in its way; a failure
// is logged without details and retried on a later request.
let billingReady:Promise<unknown>|null=null;
const setUpBilling=()=>billingReady??=billing.setup().then(
  (r:{mode:string;ready:boolean})=>console.info(r.ready?'fundraise_billing_ready':'fundraise_billing_not_configured',r.mode),
  (e:unknown)=>{billingReady=null;console.warn('fundraise_billing_setup_failed',(e as {status?:number})?.status??'unavailable');});
let run:((user:unknown,request:unknown,source?:string)=>Promise<unknown>)|null=null;
export const runFundraise=(user:unknown,request:unknown,source='web')=>{void setUpBilling();return (run??=fundraise(db,{origin:FUNDRAISE_ORIGIN,billing:billing.checkout,account,secret:linkSecret(),contextKey:contextKey(),storageLimit:files().current.limit}))(user,request,source);};
let viewRun:ReturnType<typeof viewer>|null=null;
const viewFundraise=(ctx:unknown,request:unknown)=>(viewRun??=viewer(db,{origin:FUNDRAISE_ORIGIN,secret:linkSecret(),contextKey:contextKey()}))(ctx as never,request);
// The four HTTP routes, the same handlers the development server uses (server/http.mjs).
type Handlers=ReturnType<typeof fundraiseHttp>;
let http:Handlers|null=null;
export const fundraiseRoutes=():Handlers=>http??=fundraiseHttp({db,run:runFundraise,view:viewFundraise,storages:files(),secret:linkSecret(),contextKey:contextKey(),origin:FUNDRAISE_ORIGIN,
  user:(request:Request)=>authenticatedUser(withCookies(request))});
// The handlers take web Requests; Intel's session check reads cookies the way NextRequest offers them.
const withCookies=(request:Request)=>{
  const jar=new Map((request.headers.get('cookie')??'').split(/;\s*/).filter(Boolean).map(c=>{const i=c.indexOf('=');const v=c.slice(i+1);let d=v;try{d=decodeURIComponent(v);}catch{}return [c.slice(0,i),d] as [string,string];}));
  return {cookies:{get:(name:string)=>jar.has(name)?{value:jar.get(name) as string}:undefined}};
};
// Live updates (server/live.mjs): one LISTEN connection per process, opened with the first web tab. Set
// FUNDRAISE_LISTEN_DATABASE_URL to a direct connection if DATABASE_URL goes through a transaction pooler.
import postgres from 'postgres';
import {liveHub} from './server/live.mjs';
const listener=()=>process.env.FUNDRAISE_LISTEN_DATABASE_URL?.trim()?postgres(process.env.FUNDRAISE_LISTEN_DATABASE_URL.trim(),{max:1,idle_timeout:0}):getSql();
export const fundraiseLive=liveHub((channel:string,fn:(payload:string)=>void)=>listener().listen(channel,fn));
export const fundraiseWebhook=(event:unknown)=>billing.webhook(db,event);

// Claude and ChatGPT: MCP endpoints at https://mcp.trialagents.com/fundraise/claude and /fundraise/chatgpt, forwarded here
// by the MCP service (intel_mcp fundraise_ingress.py). An access token issued for that resource with the MCP scope signs
// the person in; every tool runs through runFundraise as them, recorded as that assistant. The panel is the bundled web
// app (public/fundraise-assets/fundraise-<host>.html); its files travel through the panel's own tool (mcp/http.mjs).
import {introspectAccessToken} from '@/app/lib/oauth-server';
import {fundraiseResource,oauthIssuer,OAUTH_SCOPE} from '@/app/lib/oauth-config';
import {fundraiseMcp,fileHelpers,protectedResource} from './mcp/http.mjs';
async function authorize(token:string,audience:string){
  const info=await introspectAccessToken(token);
  if(!info.active||!info.sub||!String(info.scope).split(' ').includes(OAUTH_SCOPE)||info.resource!==audience)return null;
  const [row]=await getSql()`SELECT id,email,first_name AS "firstName",last_name AS "lastName" FROM users WHERE id=${info.sub}`;
  return row??null;
}
const panelHtml=(name:string)=>()=>readFile(path.join(process.cwd(),'public/fundraise-assets/'+name),'utf8');
let mcpFiles:ReturnType<typeof fileHelpers>|null=null;
const helpers=()=>mcpFiles??=fileHelpers({db,storages:files(),ticketKey:contextKey(),run:runFundraise});
type Handler=(request:Request)=>Promise<Response>;
let claude:Handler|null=null,chatgpt:Handler|null=null;
export const fundraiseClaudeMcp=(request:Request)=>(claude??=fundraiseMcp({authorize,run:runFundraise,readWidget:panelHtml('fundraise-claude.html'),audience:fundraiseResource(),contextKey:contextKey(),files:helpers()}))(request);
export const fundraiseChatGPTMcp=(request:Request)=>(chatgpt??=fundraiseMcp({authorize,run:runFundraise,readWidget:panelHtml('fundraise-chatgpt.html'),audience:fundraiseResource(true),contextKey:contextKey(),files:helpers()}))(request);
// The authorization server is the shared service's MCP OAuth issuer (<issuer>/oauth/intel), as for Feasibility.
export const fundraiseClaudeResourceMetadata=()=>protectedResource(oauthIssuer()+'/oauth/intel',fundraiseResource());
export const fundraiseChatGPTResourceMetadata=()=>protectedResource(oauthIssuer()+'/oauth/intel',fundraiseResource(true));

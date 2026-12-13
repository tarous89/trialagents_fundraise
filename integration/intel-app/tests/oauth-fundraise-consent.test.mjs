// The TrialAgents Fundraise wording is swapped into the shared consent page (app/oauth/authorize/route.ts), as Feasibility's
// is, for both its resources: /fundraise/claude (the Claude connection) and /fundraise/chatgpt (the ChatGPT connection). It
// must disclose the emails Fundraise sends without showing them first. Fixtures as in oauth-feasibility-consent.test.mjs.
// Staged from tarous89/trialagents_fundraise (integration/intel-app/tests).
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';

test('TrialAgents Fundraise consent names Fundraise and its automatic emails, and uses the connection of its assistant', async t => {
 const dir=await mkdtemp(join(tmpdir(),'fundraise-consent-'));
 t.after(async()=>{await rm(dir,{recursive:true,force:true});delete globalThis.oauthFixture;});
 const params=new URLSearchParams({response_type:'code',client_id:'client',redirect_uri:'https://client.invalid/callback',scope:'mcp:tools',state:'state',code_challenge:'a'.repeat(43),code_challenge_method:'S256',resource:'https://mcp.trialagents.com/mcp'});
 const f=globalThis.oauthFixture={user:{id:'owner',email:'owner@fundraise.example'},record:null,codes:[],cleared:false,asked:[]};
 const modules={
 '@/app/lib/pipeline/adapter':`export const runPipeline=async()=>{}`,
 '@/app/lib/oauth-connections':`export const hasChatGPTConnection=async(u,a,c,resource)=>{globalThis.oauthFixture.asked.push(['ChatGPT',resource]);return globalThis.oauthFixture.connected===true};export const hasClaudeConnection=async(u,a,c,resource)=>{globalThis.oauthFixture.asked.push(['Claude',resource]);return globalThis.oauthFixture.claudeConnected===true};`,
 'next/server':`export const NextResponse={redirect:(url,status=307)=>new Response(null,{status,headers:{location:String(url)}})};`,
 '@/app/lib/auth':`export const authenticatedUser=async()=>globalThis.oauthFixture.user; export const opaqueToken=()=>crypto.randomUUID();export const hashToken=x=>'hash-'+x;export const deleteRequestSession=async()=>{globalThis.oauthFixture.user=null};export const clearSessionCookie=()=>{globalThis.oauthFixture.cleared=true};`,
 '@/app/lib/oauth-config':`export const oauthIssuer=()=> 'https://intel.trialagents.com';export const pipelineResource=(claude=false)=> 'https://mcp.trialagents.com/'+(claude?'pipeline-claude':'pipeline')+'/mcp';export const oauthClaudeResource=()=> 'https://mcp.trialagents.com/claude/mcp';`,
 '@/app/lib/oauth-account-lock':`export const lockResearchOAuthAccount=async()=>{};`,
 '@/app/lib/oauth-server':`export const registeredClient=async()=>({clientName:'ChatGPT',redirectUris:globalThis.oauthFixture.redirectUris||['https://client.invalid/callback']});`,
 '@/app/lib/oauth-validation':`export const validAuthorizationRequest=p=>({clientId:p.get('client_id'),redirectUri:p.get('redirect_uri'),state:p.get('state'),codeChallenge:p.get('code_challenge'),resource:p.get('resource'),scope:p.get('scope')});`,
 'drizzle-orm':`export const eq=(a,b)=>b;export const sql=()=>null;`,
 '@/db/schema':`export const oauthAuthorizationRequests={kind:'request',id:'id'};export const oauthAuthorizationCodes={kind:'code'};`,
 '@/app/lib/feasibility-resource':`export const feasibilityResource=(chatgpt=false)=> 'https://mcp.trialagents.com/feasibility/'+(chatgpt?'chatgpt':'claude');`,
 '@/app/lib/fundraise-resource':`export const fundraiseResource=(chatgpt=false)=> 'https://mcp.trialagents.com/fundraise/'+(chatgpt?'chatgpt':'claude');`,
 '@/app/lib/outsource-resource':`export const outsourceResource=(chatgpt=false)=> 'https://mcp.trialagents.com/outsource/'+(chatgpt?'chatgpt':'claude');`,
 '@/app/lib/ctis-resource':`export const ctisResource=(chatgpt=false)=> 'https://mcp.trialagents.com/ctis/'+(chatgpt?'chatgpt':'claude');`,
 '@/db':`const f=()=>globalThis.oauthFixture;const db={execute:async()=>{},select:()=>({from:()=>({where:id=>({limit:async()=>f().record?.id===id?[f().record]:[]})})}),insert:table=>({values:async v=>{if(table.kind==='request')f().record=v;else f().codes.push(v)}}),delete:()=>({where:async()=>{f().record=null}}),transaction:async fn=>fn(db)};export const getDb=()=>db;`
 };
 await build({stdin:{contents:"export * from './app/lib/oauth-return.ts'; export * from './app/oauth/authorize/route.ts';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',outfile:join(dir,'api.mjs'),plugins:[{name:'fixtures',setup(b){b.onResolve({filter:/.*/},a=>modules[a.path]?{path:a.path,namespace:'fixture'}:null);b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:modules[a.path],loader:'ts'}));}}]});
 const api=await import(pathToFileURL(join(dir,'api.mjs')));
 const consent=async resource=>{const url=new URL('https://intel.trialagents.com/oauth/authorize?'+params);url.searchParams.set('resource',resource);return (await api.GET({nextUrl:url})).text()};
 const wording=/Manage your investor and stakeholder relations in TrialAgents Fundraise within your role/;
 const approved=/Emails drafted for your contacts are sent only when you approve them\./;
 const automatic=/Fundraise also sends email codes, access reminders, CDA reminders and team notifications on its own, without showing them to you first; they follow your workspace settings\./;
 const claude=await consent('https://mcp.trialagents.com/fundraise/claude');
 assert.match(claude,wording);
 assert.match(claude,approved);
 assert.match(claude,automatic);
 assert.match(claude,/to read and update your TrialAgents Fundraise workspace within your role\./);
 assert.doesNotMatch(claude,/search results|save research|CTIS|Outsource|Feasibility/);
 // "Connected" comes from the Claude connection for this resource.
 f.connected=true;f.claudeConnected=false;
 assert.doesNotMatch(await consent('https://mcp.trialagents.com/fundraise/claude'),/Your account is connected\./);
 f.connected=false;f.claudeConnected=true;
 assert.match(await consent('https://mcp.trialagents.com/fundraise/claude'),/Your account is connected\./);
 f.claudeConnected=false;
 assert.deepEqual(f.asked.at(-1),['Claude','https://mcp.trialagents.com/fundraise/claude']);
 // ChatGPT: the same wording, and "connected" from the ChatGPT connection for the ChatGPT resource.
 const chatgpt=await consent('https://mcp.trialagents.com/fundraise/chatgpt');
 assert.match(chatgpt,wording);
 assert.match(chatgpt,approved);
 assert.match(chatgpt,automatic);
 assert.doesNotMatch(chatgpt,/search results|save research|CTIS|Outsource|Feasibility|Your account is connected\./);
 assert.deepEqual(f.asked.at(-1),['ChatGPT','https://mcp.trialagents.com/fundraise/chatgpt']);
 f.claudeConnected=true;
 assert.doesNotMatch(await consent('https://mcp.trialagents.com/fundraise/chatgpt'),/Your account is connected\./);
 f.claudeConnected=false;f.connected=true;
 assert.match(await consent('https://mcp.trialagents.com/fundraise/chatgpt'),/Your account is connected\./);
 f.connected=false;
 // The other products keep their own wording.
 assert.doesNotMatch(await consent('https://mcp.trialagents.com/feasibility/claude'),/Fundraise/);
 assert.doesNotMatch(await consent('https://mcp.trialagents.com/outsource/claude'),/Fundraise/);
 assert.doesNotMatch(await consent('https://mcp.trialagents.com/mcp'),/Fundraise/);
});

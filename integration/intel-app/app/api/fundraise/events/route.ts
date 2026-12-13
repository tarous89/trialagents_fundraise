import {NextRequest} from 'next/server';
import {authenticatedUser} from '@/app/lib/auth';
import {fundraiseEnabled,runFundraise,fundraiseLive} from '@/app/lib/fundraise/adapter';
import {eventResponse,UUID} from '@/app/lib/fundraise/server/live.mjs';
import {reply} from '@/app/lib/fundraise/server/http.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Live updates for an open web tab (app/lib/fundraise/server/live.mjs): a Server-Sent Events stream of the workspace's
// newest audit ID, pushed by the database when a change commits (a contact opening a document, a colleague's edit).
export async function GET(request:NextRequest){
  if(!fundraiseEnabled())return reply({error:'Fundraise unavailable'},404);
  const user=await authenticatedUser(request);
  if(!user)return reply({error:'Sign in to Fundraise'},401);
  const workspace=request.nextUrl.searchParams.get('workspace')??'';
  if(!UUID.test(workspace))return reply({error:'Choose a workspace'},400);
  // Read as the person, so only members receive a workspace's updates.
  const latest=async()=>(await runFundraise(user,{op:'activity.latest',workspace},'web') as {latest:string}).latest;
  try{
    await latest();
    return await eventResponse({hub:fundraiseLive,workspace,latest,signal:request.signal});
  }catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Live updates unavailable'},error.status??503);}
}

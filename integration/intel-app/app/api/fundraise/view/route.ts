import {fundraiseEnabled,fundraiseRoutes} from '@/app/lib/fundraise/adapter';
import {reply} from '@/app/lib/fundraise/server/http.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// A contact's page (app/lib/fundraise/server/view.mjs): the link, the email code, the fundraise_viewer cookie or the
// signed-in TrialAgents account under the address the link was sent to.
export async function POST(request:Request){
  if(!fundraiseEnabled())return reply({error:'Fundraise unavailable'},404);
  try{return await fundraiseRoutes().viewer(request);}catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Fundraise could not complete the request'},error.status??500);}
}

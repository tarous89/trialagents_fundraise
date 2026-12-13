import {fundraiseEnabled,fundraiseRoutes} from '@/app/lib/fundraise/adapter';
import {reply} from '@/app/lib/fundraise/server/http.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Team operations (app/lib/fundraise/server/store.mjs) for the signed-in TrialAgents user. The handler is shared with the
// development server (server/http.mjs): no Authorization header, the Fundraise origin only, JSON with a size cap.
export async function POST(request:Request){
  if(!fundraiseEnabled())return reply({error:'Fundraise unavailable'},404);
  try{return await fundraiseRoutes().team(request);}catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Fundraise could not complete the request'},error.status??500);}
}

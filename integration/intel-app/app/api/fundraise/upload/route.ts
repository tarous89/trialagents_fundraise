import {fundraiseEnabled,fundraiseRoutes} from '@/app/lib/fundraise/adapter';
import {reply} from '@/app/lib/fundraise/server/http.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// A file as the request body, streamed to storage as it arrives (Postgres parts, or the bucket when FUNDRAISE_S3_* is
// set); never read whole into memory, so a 100 MB document does not count against the shared service's 512 MiB.
export async function POST(request:Request){
  if(!fundraiseEnabled())return reply({error:'Fundraise unavailable'},404);
  try{return await fundraiseRoutes().upload(request);}catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'Fundraise could not store the file'},error.status??500);}
}

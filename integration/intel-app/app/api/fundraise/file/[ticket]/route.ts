import {fundraiseEnabled,fundraiseRoutes} from '@/app/lib/fundraise/adapter';
import {reply} from '@/app/lib/fundraise/server/http.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// A file by its ticket (10 minutes, bound to the person and the purpose), streamed with Range; a watermarked room's PDFs
// are stamped with the viewer's address. The ticket is checked against the team member or the contact asking.
export async function GET(request:Request,{params}:{params:Promise<{ticket:string}>}){
  if(!fundraiseEnabled())return reply({error:'Fundraise unavailable'},404);
  try{return await fundraiseRoutes().file(request,(await params).ticket);}catch(e){const error=e as {status?:number;message?:string};return reply({error:error.status?error.message:'The file is unavailable'},error.status??500);}
}

// MCP endpoint for Claude: https://mcp.trialagents.com/fundraise/claude, forwarded here by the MCP service.
import {fundraiseClaudeMcp} from '@/app/lib/fundraise/adapter';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handle=(request:Request)=>process.env.FUNDRAISE_ENABLED!=='false'?fundraiseClaudeMcp(request):new Response(null,{status:404});
export const GET=handle,POST=handle,DELETE=handle;

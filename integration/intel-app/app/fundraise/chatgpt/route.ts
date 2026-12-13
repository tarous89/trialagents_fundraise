// MCP endpoint for ChatGPT: https://mcp.trialagents.com/fundraise/chatgpt, forwarded here by the MCP service.
import {fundraiseChatGPTMcp} from '@/app/lib/fundraise/adapter';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const handle=(request:Request)=>process.env.FUNDRAISE_ENABLED!=='false'?fundraiseChatGPTMcp(request):new Response(null,{status:404});
export const GET=handle,POST=handle,DELETE=handle;

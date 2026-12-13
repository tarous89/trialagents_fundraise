// OAuth protected resource metadata for the Fundraise ChatGPT endpoint (RFC 9728).
import {fundraiseChatGPTResourceMetadata} from '@/app/lib/fundraise/adapter';
export const runtime='nodejs';
export async function GET(){return process.env.FUNDRAISE_ENABLED!=='false'?fundraiseChatGPTResourceMetadata():new Response(null,{status:404})}

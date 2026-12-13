// OAuth protected resource metadata for the Fundraise Claude endpoint (RFC 9728).
import {fundraiseClaudeResourceMetadata} from '@/app/lib/fundraise/adapter';
export const runtime='nodejs';
export async function GET(){return process.env.FUNDRAISE_ENABLED!=='false'?fundraiseClaudeResourceMetadata():new Response(null,{status:404})}

import type {FundraiseDb} from './types.mjs';
type Fn=(...args:never[])=>unknown;
export function stripeBilling(options:{stripeRequest:Fn;stripeMode:Fn;priceId:(mode:string,plan:string)=>string|undefined;origin?:string}):{checkout:(...args:never[])=>Promise<unknown>;webhook:(db:FundraiseDb,event:unknown)=>Promise<boolean>;setup:()=>Promise<{mode:string;ready:boolean;price?:string;portal?:string}>};

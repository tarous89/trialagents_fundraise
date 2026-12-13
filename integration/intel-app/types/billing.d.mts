import type {FundraiseDb} from './types.mjs';
export function stripeBilling(options:{stripeRequest:Function;stripeMode:Function;priceId:Function;origin?:string}):{checkout:Function;webhook:(db:FundraiseDb,event:unknown)=>Promise<boolean>;setup:()=>Promise<{mode:string;ready:boolean;price?:string;portal?:string}>};

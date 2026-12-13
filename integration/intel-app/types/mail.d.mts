import type {FundraiseDb} from './types.mjs';
export type Send=(message:unknown)=>Promise<unknown>;
export function deliverMail(db:FundraiseDb,send:Send,options?:{limit?:number;logo?:string;now?:()=>Date}):Promise<unknown>;
export function scheduleWeekly(db:FundraiseDb,options?:{origin?:string;now?:Date}):Promise<unknown>;
export function resendSender(options:{apiKey:string;from?:string;fetch?:typeof fetch}):Send;

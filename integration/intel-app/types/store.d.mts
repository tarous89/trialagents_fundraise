import type {FundraiseDb} from './types.mjs';
export function fundraise(db:FundraiseDb,options:{origin?:string;billing?:Function;account?:{read:(user:any)=>Promise<unknown>;save:(user:any,input:any)=>Promise<unknown>;support:(user:any,message:string)=>Promise<void>};secret?:string;contextKey?:string;storageLimit?:number;now?:()=>Date}):(user:unknown,request:unknown,source?:string)=>Promise<unknown>;
export function pruneAudit(db:FundraiseDb,before:Date|string):Promise<number>;

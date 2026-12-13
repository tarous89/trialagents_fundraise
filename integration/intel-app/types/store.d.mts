import type {FundraiseDb} from './types.mjs';
export type Person={id:string;email:string;firstName?:string;lastName?:string};
export type Account={read:(user:Person)=>Promise<unknown>;save:(user:Person,input:{firstName:string;lastName:string;organization:string})=>Promise<unknown>;support:(user:Person,message:string)=>Promise<void>};
export function fundraise(db:FundraiseDb,options:{origin?:string;billing?:(...args:never[])=>Promise<unknown>;account?:Account;secret?:string;contextKey?:string;storageLimit?:number;now?:()=>Date}):(user:unknown,request:unknown,source?:string)=>Promise<unknown>;
export function pruneAudit(db:FundraiseDb,before:Date|string):Promise<number>;

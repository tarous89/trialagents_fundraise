import type {FundraiseDb} from './types.mjs';
import type {Storages} from './storage.mjs';
type Handler=(request:Request)=>Promise<Response>;
export function reply(body:unknown,status?:number,extra?:Record<string,string>):Response;
export function fundraiseHttp(options:{db:FundraiseDb;run:(user:any,request:any,source?:string)=>Promise<unknown>;view:(ctx:any,request:any)=>Promise<any>;storages:Storages;secret:string;contextKey:string;origin?:string;user:(request:Request)=>Promise<unknown>;secure?:boolean}):{team:Handler;viewer:Handler;upload:Handler;file:(request:Request,ticket:string)=>Promise<Response>};

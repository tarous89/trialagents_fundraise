import type {FundraiseDb} from '../server/types.mjs';
import type {Storages} from '../server/storage.mjs';
type Handler=(request:Request)=>Promise<Response>;
export type FileHelpers=(user:unknown)=>{upload:(w:string,name:string,bytes:Uint8Array)=>Promise<unknown>;text:(w:string,document:string)=>Promise<unknown>;read:(w:string,ticket:string)=>Promise<unknown>};
export const claudeResource:string;
export const chatgptResource:string;
export function protectedResource(issuer?:string,audience?:string):Response;
export function fileHelpers(options:{db:FundraiseDb;storages:Storages;ticketKey:string;run:(user:unknown,request:unknown,source?:string)=>Promise<unknown>}):FileHelpers;
export function fundraiseMcp(options:{authorize:(token:string,audience:string)=>Promise<unknown>;run:(user:unknown,request:unknown,source?:string)=>Promise<unknown>;readWidget?:()=>Promise<string>;audience?:string;version?:string;contextKey?:string;files?:FileHelpers}):Handler;

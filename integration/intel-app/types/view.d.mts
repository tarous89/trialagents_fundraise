import type {FundraiseDb} from './types.mjs';
export type ViewerContext={cookie?:string;account?:{id:string;email:string}|null;ip?:string};
export function viewer(db:FundraiseDb,options:{origin?:string;secret?:string;contextKey?:string;now?:()=>Date}):(ctx:ViewerContext,request:unknown)=>Promise<{result:unknown;cookie?:{value:string;maxAge:number}|null}>;

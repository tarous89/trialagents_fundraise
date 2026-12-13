export type LiveHub={subscribe(workspace:string,fn:(id:string)=>void):Promise<()=>void>;readonly size:number};
export function liveHub(listen:(channel:string,fn:(payload:string)=>void)=>unknown):LiveHub;
export const UUID:RegExp;
export const streamHeaders:Record<string,string>;
export function openStream(options:{hub:LiveHub;workspace:string;latest:()=>Promise<string>;write:(text:string)=>void;heartbeat?:number}):Promise<()=>void>;
export function eventResponse(options:{hub:LiveHub;workspace:string;latest:()=>Promise<string>;signal?:AbortSignal}):Promise<Response>;

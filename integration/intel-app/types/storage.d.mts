import type {FundraiseDb} from './types.mjs';
export type Storage={backend:'pg'|'s3';limit:number;put:(...args:never[])=>Promise<unknown>;get:(...args:never[])=>AsyncIterable<Uint8Array>;remove:(...args:never[])=>Promise<unknown>};
export type Storages={current:Storage;of:(file:{backend:string})=>Storage;pg:Storage;s3:Storage|null};
export function storageFor(db:FundraiseDb,env?:Record<string,string|undefined>,fetch?:typeof globalThis.fetch):Storages;

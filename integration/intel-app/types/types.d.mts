export type FundraiseDb={transaction:<T>(fn:(q:(sql:string,params:unknown[])=>Promise<unknown>)=>Promise<T>)=>Promise<unknown>};

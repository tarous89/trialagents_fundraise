// Query parameters as plain text, whatever the host's driver does with JavaScript types. In the Intel app, Outsource
// shares the postgres.js client that drizzle-orm also wraps, and drizzle replaces that client's serializers for dates
// and JSON with pass-throughs: a Date or an object parameter then reaches the wire unconverted and the driver throws
// (ERR_INVALID_ARG_TYPE). Dates become ISO timestamps and objects JSON, which Postgres reads the same either way.
const param = x => x instanceof Date ? x.toISOString()
  : Array.isArray(x) ? x.map(y => y instanceof Date ? y.toISOString() : y)
  : x !== null && typeof x === 'object' && !(x instanceof Uint8Array) ? JSON.stringify(x)
  : x
export const portable = db => ({transaction: fn => db.transaction(q => fn((sql, params) => q(sql, params ? params.map(param) : params)))})

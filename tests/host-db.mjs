// The database as the Intel app's shared postgres.js client handles it, for the suites. drizzle-orm wraps that client and
// makes its serializers for dates and JSON pass-throughs, and its parsers for dates too: a Date or an object parameter
// reaches the wire unconverted and the driver throws, and timestamps come back as Postgres text, not Date objects.
// raw(pg) refuses those parameters and returns that text; hostDb(pg) is raw behind portable(), as the adapter runs it.
import {portable} from '../app/server/params.mjs'

// Postgres text output: timestamptz '2026-12-06 12:00:00.123+00' (UTC sessions), timestamp without zone, date.
const text = (d, type) => {
  const iso = d.toISOString(), day = iso.slice(0, 10), time = iso.slice(11, 23).replace(/\.000$/, '')
  return type === 1082 ? day : type === 1114 ? day + ' ' + time : day + ' ' + time + '+00'
}
const refuse = (x, sql) => {
  const bad = x instanceof Date || Array.isArray(x) && x.some(y => y instanceof Date) || x !== null && typeof x === 'object' && !Array.isArray(x) && !(x instanceof Uint8Array)
  if (bad) throw Object.assign(new TypeError('The "string" argument must be of type string or an instance of Buffer or ArrayBuffer. Received ' + (x instanceof Date ? 'an instance of Date' : 'an object') + ' in: ' + sql.slice(0, 80)), {code: 'ERR_INVALID_ARG_TYPE'})
}
export const raw = pg => ({transaction: fn => pg.transaction(tx => fn(async (sql, params = []) => {
  for (const x of params) refuse(x, sql)
  const {rows, fields} = await tx.query(sql, params)
  const dates = fields.filter(f => [1082, 1114, 1184].includes(f.dataTypeID))
  for (const row of rows) for (const f of dates) if (row[f.name] instanceof Date) row[f.name] = text(row[f.name], f.dataTypeID)
  return rows
}))})
export const hostDb = pg => portable(raw(pg))

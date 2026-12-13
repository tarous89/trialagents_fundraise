// Document storage (PRODUCTION.md › Documents: storage and the viewer): one interface, two backends.
//   put(workspace, id, chunks) -> {key}            chunks: an async iterable of Uint8Array, written as it arrives
//   get(workspace, file, {start, end}) -> async iterable of Uint8Array (end inclusive, as in an HTTP Range)
//   remove(workspace, file)
// - Postgres: fundraise.blob holds 1 MB parts; 25 MB a file.
// - An S3-compatible bucket (Cloudflare R2, AWS S3) when FUNDRAISE_S3_* is set; 100 MB a file. Objects are named
//   w/<workspace>/<file id>, never public: every read goes through the file route. Requests are signed here (AWS
//   Signature Version 4) with the injected fetch, so there is no SDK to load and the tests use an in-memory stub.
// The backend is chosen per file at upload and kept on the file row, so adding a bucket later leaves earlier files readable.
import {createHash, createHmac} from 'node:crypto'
import {PG_FILE_BYTES, BUCKET_FILE_BYTES} from './rules.mjs'
export const PART = 1024 * 1024

// Bytes in parts of exactly `size` (the last one shorter), whatever sizes the source yields.
export async function* rechunk(chunks, size) {
  let buf = new Uint8Array(size), at = 0
  for await (const c of chunks) {
    let i = 0
    while (i < c.length) {
      const n = Math.min(size - at, c.length - i)
      buf.set(c.subarray(i, i + n), at); at += n; i += n
      if (at === size) { yield buf; buf = new Uint8Array(size); at = 0 }
    }
  }
  if (at) yield buf.subarray(0, at)
}
const bytes = b => b instanceof Uint8Array ? b : new Uint8Array(b)

export function pgStorage(db) {
  return {
    backend: 'pg', limit: PG_FILE_BYTES,
    // Each part is its own short transaction, so a 25 MB upload never holds one connection or one statement for long.
    async put(w, id, chunks) {
      let part = 0
      for await (const p of rechunk(chunks, PART)) {
        const n = part++
        await db.transaction(q => q('INSERT INTO fundraise.blob(workspace_id,file_id,part,bytes) VALUES($1,$2,$3,$4)', [w, id, n, p]))
      }
      return {key: 'pg:' + id}
    },
    async *get(w, file, {start = 0, end = Number(file.size) - 1} = {}) {
      if (end < start) return
      for (let n = Math.floor(start / PART); n <= Math.floor(end / PART); n++) {
        const [row] = await db.transaction(q => q('SELECT bytes FROM fundraise.blob WHERE workspace_id=$1 AND file_id=$2 AND part=$3', [w, file.id, n]))
        if (!row) throw Object.assign(new Error('File part missing'), {status: 500})
        const b = bytes(row.bytes), from = n * PART
        yield b.subarray(Math.max(0, start - from), Math.min(b.length, end - from + 1))
      }
    },
    async remove(w, file) { await db.transaction(q => q('DELETE FROM fundraise.blob WHERE workspace_id=$1 AND file_id=$2', [w, file.id])) },
  }
}

// AWS Signature Version 4 for S3-compatible APIs (R2 uses region 'auto').
const sha = b => createHash('sha256').update(b).digest('hex')
const hmac = (k, s) => createHmac('sha256', k).update(s).digest()
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())
export function signS3({method, url, headers = {}, body, accessKeyId, secretAccessKey, region, now = new Date()}) {
  const u = new URL(url), amz = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''), date = amz.slice(0, 8)
  const payload = body == null ? sha('') : typeof body === 'string' || body instanceof Uint8Array ? sha(body) : 'UNSIGNED-PAYLOAD'
  const h = {...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v)])), host: u.host, 'x-amz-date': amz, 'x-amz-content-sha256': payload}
  const names = Object.keys(h).sort()
  const query = [...u.searchParams].map(([k, v]) => [enc(k), enc(v)]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1).map(([k, v]) => k + '=' + v).join('&')
  const path = u.pathname.split('/').map(p => enc(decodeURIComponent(p))).join('/')
  const canonical = [method, path, query, names.map(n => n + ':' + h[n].trim()).join('\n') + '\n', names.join(';'), payload].join('\n')
  const scope = date + '/' + region + '/s3/aws4_request'
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, sha(canonical)].join('\n')
  const k = hmac(hmac(hmac(hmac('AWS4' + secretAccessKey, date), region), 's3'), 'aws4_request')
  const signature = createHmac('sha256', k).update(toSign).digest('hex')
  return {...h, authorization: 'AWS4-HMAC-SHA256 Credential=' + accessKeyId + '/' + scope + ', SignedHeaders=' + names.join(';') + ', Signature=' + signature}
}

// FUNDRAISE_S3_ENDPOINT (e.g. https://<account>.r2.cloudflarestorage.com), _BUCKET, _ACCESS_KEY_ID, _SECRET_ACCESS_KEY,
// _REGION (default 'auto'). Large files go up in 8 MB parts (multipart upload), so an upload never sits in memory whole.
export const S3_PART = 8 * 1024 * 1024
export function s3Storage({endpoint, bucket, accessKeyId, secretAccessKey, region = 'auto', fetch = globalThis.fetch}) {
  const base = endpoint.replace(/\/+$/, '') + '/' + encodeURIComponent(bucket) + '/'
  const objectUrl = (w, id) => base + 'w/' + w + '/' + id
  async function call(method, url, {headers = {}, body} = {}) {
    const signed = signS3({method, url, headers, body, accessKeyId, secretAccessKey, region})
    const res = await fetch(url, {method, headers: signed, body, signal: AbortSignal.timeout(120000)})
    if (!res.ok && res.status !== 206) { const t = await res.text().catch(() => ''); throw Object.assign(new Error('Storage returned ' + res.status), {status: 502, detail: t.slice(0, 200)}) }
    return res
  }
  return {
    backend: 's3', limit: BUCKET_FILE_BYTES,
    async put(w, id, chunks) {
      const url = objectUrl(w, id)
      const it = rechunk(chunks, S3_PART)[Symbol.asyncIterator]()
      const first = await it.next()
      const firstPart = first.done ? new Uint8Array(0) : first.value.slice()
      const second = first.done ? {done: true} : await it.next()
      // One part: a plain PUT.
      if (second.done) { await call('PUT', url, {headers: {'content-type': 'application/octet-stream', 'content-length': firstPart.length}, body: firstPart}); return {key: 'w/' + w + '/' + id} }
      const created = await (await call('POST', url + '?uploads=')).text()
      const uploadId = /<UploadId>([^<]+)<\/UploadId>/.exec(created)?.[1]
      if (!uploadId) throw Object.assign(new Error('Storage did not start the upload'), {status: 502})
      const etags = []
      try {
        let n = 1
        for (let part = firstPart, next = second; part; ) {
          const res = await call('PUT', url + '?partNumber=' + n + '&uploadId=' + encodeURIComponent(uploadId), {headers: {'content-length': part.length}, body: part})
          etags.push([n++, res.headers.get('etag')])
          if (next.done) break
          part = next.value.slice(); next = await it.next()
        }
        const xml = '<CompleteMultipartUpload>' + etags.map(([n, e]) => '<Part><PartNumber>' + n + '</PartNumber><ETag>' + e + '</ETag></Part>').join('') + '</CompleteMultipartUpload>'
        await call('POST', url + '?uploadId=' + encodeURIComponent(uploadId), {headers: {'content-type': 'application/xml'}, body: xml})
      } catch (e) {
        await call('DELETE', url + '?uploadId=' + encodeURIComponent(uploadId)).catch(() => {})
        throw e
      }
      return {key: 'w/' + w + '/' + id}
    },
    async *get(w, file, {start = 0, end = Number(file.size) - 1} = {}) {
      if (end < start) return
      const res = await call('GET', base + file.key, {headers: {range: 'bytes=' + start + '-' + end}})
      if (!res.body) { yield new Uint8Array(await res.arrayBuffer()); return }
      for await (const c of res.body) yield bytes(c)
    },
    async remove(w, file) { await call('DELETE', base + file.key) },
  }
}

// Both backends: the bucket for new files when it is configured, and whichever backend a file was stored with to read it.
export function storageFor(db, env = {}, fetch = globalThis.fetch) {
  const pg = pgStorage(db)
  const s3 = env.FUNDRAISE_S3_ENDPOINT && env.FUNDRAISE_S3_BUCKET && env.FUNDRAISE_S3_ACCESS_KEY_ID && env.FUNDRAISE_S3_SECRET_ACCESS_KEY
    ? s3Storage({endpoint: env.FUNDRAISE_S3_ENDPOINT.trim(), bucket: env.FUNDRAISE_S3_BUCKET.trim(), accessKeyId: env.FUNDRAISE_S3_ACCESS_KEY_ID.trim(), secretAccessKey: env.FUNDRAISE_S3_SECRET_ACCESS_KEY.trim(), region: (env.FUNDRAISE_S3_REGION || 'auto').trim(), fetch})
    : null
  return {current: s3 || pg, of: file => file.backend === 's3' ? (s3 ?? (() => { throw Object.assign(new Error('The document bucket is not configured'), {status: 503}) })()) : pg, pg, s3}
}

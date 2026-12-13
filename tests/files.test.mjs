// Step 4: files (app/server/storage.mjs, files.mjs, extract.mjs): streamed uploads to Postgres (25 MB) and to an
// S3-compatible bucket (100 MB, an in-memory stub), read back by range; type sniffing with SVG refused; tickets refused
// when forged, expired or for someone else; a stamped PDF holds the viewer's email; a Postgres file readable after a bucket.
import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {makeWorld} from './world.mjs'
import {receive, serve, ticket, sniff, parseRange} from '../app/server/files.mjs'
import {storageFor, signS3} from '../app/server/storage.mjs'
import {extractText} from '../app/server/extract.mjs'
import {DEV_SECRET} from '../app/server/store.mjs'

const KEY = DEV_SECRET + '-files'
// An S3-compatible bucket in memory: single PUT, multipart upload, ranged GET, DELETE. Every request must be signed.
function bucket() {
  const objects = new Map(), uploads = new Map(), calls = []
  let n = 0
  const fetch = async (url, init = {}) => {
    const u = new URL(url), key = decodeURIComponent(u.pathname.replace(/^\/media\//, '')), h = init.headers || {}
    calls.push({method: init.method, path: u.pathname, query: u.search})
    if (!/^AWS4-HMAC-SHA256 Credential=AKIA_TEST\/\d{8}\/auto\/s3\/aws4_request, SignedHeaders=[\w;-]+, Signature=[0-9a-f]{64}$/.test(h.authorization || '')) return new Response('unsigned', {status: 403})
    const body = init.body == null ? null : new Uint8Array(typeof init.body === 'string' ? new TextEncoder().encode(init.body) : init.body)
    if (init.method === 'POST' && u.searchParams.has('uploads')) { const id = 'up' + ++n; uploads.set(id, []); return new Response('<InitiateMultipartUploadResult><UploadId>' + id + '</UploadId></InitiateMultipartUploadResult>') }
    if (init.method === 'PUT' && u.searchParams.has('partNumber')) { uploads.get(u.searchParams.get('uploadId'))[Number(u.searchParams.get('partNumber')) - 1] = body; return new Response('', {headers: {etag: '"p' + u.searchParams.get('partNumber') + '"'}}) }
    if (init.method === 'POST' && u.searchParams.has('uploadId')) { const parts = uploads.get(u.searchParams.get('uploadId')); objects.set(key, Buffer.concat(parts)); uploads.delete(u.searchParams.get('uploadId')); return new Response('<CompleteMultipartUploadResult/>') }
    if (init.method === 'DELETE' && u.searchParams.has('uploadId')) { uploads.delete(u.searchParams.get('uploadId')); return new Response('', {status: 204}) }
    if (init.method === 'PUT') { objects.set(key, Buffer.from(body)); return new Response('') }
    if (init.method === 'DELETE') { objects.delete(key); return new Response('', {status: 204}) }
    if (init.method === 'GET') {
      const o = objects.get(key); if (!o) return new Response('missing', {status: 404})
      const m = /^bytes=(\d+)-(\d+)$/.exec(h.range || '')
      return m ? new Response(o.subarray(Number(m[1]), Number(m[2]) + 1), {status: 206}) : new Response(o)
    }
    return new Response('?', {status: 400})
  }
  return {fetch, objects, calls}
}
const ENV = {FUNDRAISE_S3_ENDPOINT: 'https://account.r2.example', FUNDRAISE_S3_BUCKET: 'media', FUNDRAISE_S3_ACCESS_KEY_ID: 'AKIA_TEST', FUNDRAISE_S3_SECRET_ACCESS_KEY: 'secret'}
// A large body of known bytes, in 1 MB chunks: byte i is (i * 7 + 3) & 255.
const body = size => (async function* () { for (let at = 0; at < size; at += 1048576) { const n = Math.min(1048576, size - at), b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = ((at + i) * 7 + 3) & 255; if (at === 0) b.set(new TextEncoder().encode('%PDF-1.7\n')); yield b } })()
const expected = (i) => i < 9 ? new TextEncoder().encode('%PDF-1.7\n')[i] : (i * 7 + 3) & 255
const collect = async it => { const out = []; for await (const c of it) out.push(c); return Buffer.concat(out) }

let W
before(async () => { W = await makeWorld() })
after(() => W.pg.close())

test('Postgres: a 25 MB upload streams in, reads back whole and by range; over 25 MB is refused', async () => {
  const u = W.userOf('pgfile'), w = await W.fresh(u), size = 25 * 1048576
  const f = await receive(W.db, W.storages, {workspace: w, by: u.id, name: 'Data package.pdf', source: body(size)})
  assert.equal(f.backend, 'pg'); assert.equal(f.size, size); assert.equal(f.type, 'PDF')
  assert.equal(Number((await W.pg.query('SELECT count(*) AS n FROM fundraise.blob WHERE file_id=$1', [f.id])).rows[0].n), 25)
  const t = ticket(KEY, {workspace: w, file: f.id, purpose: 'view', who: 'm:' + u.id, name: 'Data package'})
  const part = await serve(W.db, W.storages, KEY, t, {range: 'bytes=1048570-1048590', who: ['m:' + u.id]})
  assert.equal(part.status, 206); assert.equal(part.headers['Content-Range'], 'bytes 1048570-1048590/' + size)
  const got = await collect(part.body)
  assert.equal(got.length, 21); for (let i = 0; i < 21; i++) assert.equal(got[i], expected(1048570 + i))
  const tail = await collect((await serve(W.db, W.storages, KEY, t, {range: 'bytes=-5'})).body)
  assert.deepEqual([...tail], [0, 1, 2, 3, 4].map(i => expected(size - 5 + i)))
  const whole = await serve(W.db, W.storages, KEY, t, {})
  assert.equal(whole.status, 200); assert.equal(whole.headers['Content-Length'], String(size)); assert.equal(whole.headers['Content-Disposition'].split(';')[0], 'inline')
  assert.equal(whole.headers['Cache-Control'], 'private, no-store'); assert.equal(whole.headers['X-Content-Type-Options'], 'nosniff'); assert.equal(whole.headers['Content-Security-Policy'], undefined)
  assert.equal(createHash('sha256').update(await collect(whole.body)).digest('hex'), f.sha256)
  assert.equal((await serve(W.db, W.storages, KEY, t, {range: 'bytes=' + size + '-'})).status, 416)
  await assert.rejects(receive(W.db, W.storages, {workspace: w, by: u.id, name: 'Big.pdf', source: body(size + 1)}), e => e.status === 413 && /25 MB/.test(e.message))
  assert.equal(Number((await W.pg.query('SELECT count(*) AS n FROM fundraise.file WHERE workspace_id=$1 AND name=$2', [w, 'Big.pdf'])).rows[0].n), 0)
})

test('bucket: a 100 MB upload goes up in parts, reads back by range; a Postgres file stays readable once a bucket is configured', async () => {
  const B = bucket(), u = W.userOf('s3file'), w = await W.fresh(u)
  const before = await receive(W.db, W.storages, {workspace: w, by: u.id, name: 'Earlier.pdf', source: body(3000)})
  const storages = storageFor(W.db, ENV, B.fetch), size = 100 * 1048576
  assert.equal(storages.current.backend, 's3'); assert.equal(storages.current.limit, size)
  const f = await receive(W.db, storages, {workspace: w, by: u.id, name: 'Preclinical package.pdf', source: body(size)})
  assert.equal(f.backend, 's3'); assert.equal(f.key, 'w/' + w + '/' + f.id); assert.equal(f.size, size)
  assert.equal(B.calls.filter(c => c.method === 'PUT' && /partNumber/.test(c.query)).length, 13)
  assert.equal(B.objects.get('w/' + w + '/' + f.id).length, size)
  const t = ticket(KEY, {workspace: w, file: f.id, purpose: 'download', who: 'v:elena@np.example', name: 'Preclinical package'})
  const r = await serve(W.db, storages, KEY, t, {range: 'bytes=99000000-99000009', who: ['v:elena@np.example']})
  assert.equal(r.status, 206); assert.equal(r.headers['Content-Disposition'].split(';')[0], 'attachment')
  assert.deepEqual([...await collect(r.body)], Array.from({length: 10}, (_, i) => expected(99000000 + i)))
  // The file kept in Postgres before the bucket existed is still read from Postgres.
  const old = await serve(W.db, storages, KEY, ticket(KEY, {workspace: w, file: before.id, purpose: 'view', who: 'm:' + u.id}), {})
  assert.equal((await collect(old.body)).length, 3000)
  // One-part uploads are a single PUT; over 100 MB is refused and the parts are dropped.
  const small = await receive(W.db, storages, {workspace: w, by: u.id, name: 'Small.pdf', source: body(2000)})
  assert.equal(B.objects.get('w/' + w + '/' + small.id).length, 2000)
  await assert.rejects(receive(W.db, storages, {workspace: w, by: u.id, name: 'Huge.pdf', source: body(size + 1)}), e => e.status === 413)
  assert.equal([...B.objects.keys()].length, 2)
  // Requests are signed with Signature Version 4 (checked against a known vector of the canonical form).
  const s = signS3({method: 'GET', url: 'https://examplebucket.s3.amazonaws.com/test.txt', headers: {range: 'bytes=0-9'}, accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1', now: new Date('2013-05-24T00:00:00Z')})
  assert.equal(s.authorization, 'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41')
})

test('types are sniffed from the bytes; SVG is refused; other files are download-only with a sandbox', async () => {
  const enc = s => new TextEncoder().encode(s)
  assert.equal(sniff(enc('%PDF-1.4 x'), 'a.docx').type, 'PDF')
  assert.equal(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]), 'a.pdf').mime, 'image/png')
  assert.equal(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), 'x').mime, 'image/jpeg')
  assert.equal(sniff(enc('GIF89a...'), 'x').mime, 'image/gif')
  assert.equal(sniff(enc('RIFF....WEBPVP8 '), 'x').mime, 'image/webp')
  assert.equal(sniff(new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...enc('xl/workbook.xml')]), 'model').type, 'Excel')
  assert.equal(sniff(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), 'deck.pptx').type, 'PowerPoint')
  assert.equal(sniff(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), 'old.doc').type, 'Word')
  assert.equal(sniff(enc('<!DOCTYPE html><html>'), 'x.pdf').type, 'HTML')
  assert.equal(sniff(enc('a,b\n1,2\n'), 'x.csv').type, 'CSV')
  assert.equal(sniff(enc('notes'), 'x.txt').type, 'Text')
  assert.equal(sniff(new Uint8Array([0, 1, 2, 3, 0, 9]), 'x.bin').type, 'File')
  for (const svg of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', '<?xml version="1.0"?>\n<svg onload="alert(1)"/>', '  <!-- x --><svg>'])
    assert.throws(() => sniff(enc(svg), 'logo.png'), e => e.status === 415)
  const u = W.userOf('types'), w = await W.fresh(u)
  await assert.rejects(W.upload(w, u.id, {name: 'logo.svg', bytes: enc('<svg xmlns="http://www.w3.org/2000/svg"/>')}), e => e.status === 415)
  assert.equal(Number((await W.pg.query('SELECT count(*) AS n FROM fundraise.blob WHERE workspace_id=$1', [w])).rows[0].n), 0)
  const html = await W.upload(w, u.id, {name: 'page.html', bytes: enc('<!doctype html><html><script>alert(1)</script><p>Hi</p></html>')})
  const r = await serve(W.db, W.storages, KEY, ticket(KEY, {workspace: w, file: html.id, purpose: 'download', who: 'm:' + u.id}), {})
  assert.equal(r.headers['Content-Security-Policy'], 'sandbox'); assert.equal(r.headers['Content-Type'], 'text/html')
  assert.deepEqual(parseRange('bytes=5-', 10), {start: 5, end: 9}); assert.equal(parseRange('items=1-2', 10), null); assert.deepEqual(parseRange('bytes=12-', 10), {unsatisfiable: true})
})

test('tickets: forged, expired or for someone else are refused; a stamped PDF holds the viewer’s email; text extraction', async () => {
  const X = await W.roomWorld('tickets'), {view} = W
  const {PDFDocument, StandardFonts} = await import('pdf-lib')
  const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica)
  doc.addPage([400, 400]).drawText('Preclinical summary: NOAEL 30 mg/kg', {x: 20, y: 300, size: 12, font})
  const report = await W.newDoc(X.w, X.u, {name: 'Report.pdf', bytes: await doc.save()}, X.folder)
  const D = await W.run(X.u, {op: 'bootstrap', workspace: X.w})
  await W.run(X.u, W.req(X.w, 'room.save', {room: X.room, add: [report]}, {revision: D.rooms[0].revision}))
  const elena = await W.signIn(X.links.elena)
  const dl = (await view({cookie: elena}, {op: 'doc.download', input: {token: X.links.elena, share: X.shares[0], document: report}})).result
  // Someone else's ticket, a forged one, an expired one.
  await assert.rejects(serve(W.db, W.storages, KEY, dl.ticket, {who: ['v:ravi@hb-tickets.example']}), e => e.status === 403)
  await assert.rejects(serve(W.db, W.storages, KEY, dl.ticket.replace(/.$/, c => c === 'A' ? 'B' : 'A'), {}), e => e.status === 403)
  // Every one-character change of the signature's last character is refused (its unused bits included).
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef') if (c !== dl.ticket.at(-1)) await assert.rejects(serve(W.db, W.storages, KEY, dl.ticket.slice(0, -1) + c, {}), e => e.status === 403)
  await assert.rejects(serve(W.db, W.storages, 'another key', dl.ticket, {}), e => e.status === 403)
  await assert.rejects(serve(W.db, W.storages, KEY, dl.ticket, {now: Date.now() + 11 * 60 * 1000}), e => e.status === 410)
  const [body] = dl.ticket.split('.'), forged = JSON.parse(Buffer.from(body, 'base64url')); forged.f = X.deck
  await assert.rejects(serve(W.db, W.storages, KEY, Buffer.from(JSON.stringify(forged)).toString('base64url') + '.' + dl.ticket.split('.')[1], {}), e => e.status === 403)
  // The stamped download: the whole file, not by range, with the viewer's email on every page.
  const r = await serve(W.db, W.storages, KEY, dl.ticket, {who: ['v:elena@np-tickets.example'], range: 'bytes=0-10'})
  assert.equal(r.status, 200); assert.equal(r.headers['Accept-Ranges'], undefined)
  const stamped = await collect(r.body)
  const text = (await extractText(stamped, 'PDF')).text
  assert.match(text, /elena@np-tickets\.example/); assert.match(text, /NOAEL 30 mg\/kg/)
  // The original is unchanged (stamped copies are never stored).
  const orig = await extractText(await collect((await serve(W.db, W.storages, KEY, ticket(KEY, {workspace: X.w, file: D.documents.find(d => d.id === report)?.versions?.[0]?.file || (await W.pg.query('SELECT file_id FROM fundraise.document_version WHERE document_id=$1', [report])).rows[0].file_id, purpose: 'view', who: 'm:' + X.u.id}), {})).body), 'PDF')
  assert.doesNotMatch(orig.text, /elena@/)
  // Without a watermark: not stamped. Text from HTML; a long text is cut and says so.
  assert.equal((await extractText(new TextEncoder().encode('<p>Hello <b>there</b></p><script>x</script>'), 'HTML')).text, 'Hello there')
  const long = await extractText(new TextEncoder().encode('x'.repeat(50)), 'Text', {limit: 10})
  assert.equal(long.truncated, true); assert.equal(long.text.length, 10)
  assert.equal((await extractText(new Uint8Array([1]), 'Excel')).extractable, false)
})

// Files (PRODUCTION.md › Documents: storage and the viewer). New in Fundraise: Feasibility kept 8 MB data URLs in Postgres.
// - receive(): an upload streams to storage as it arrives (no JSON, no base64), with its size and sha256 computed on the way
//   and its type sniffed from the first bytes. SVG is refused; anything not recognised is kept as a download-only file.
// - Tickets: every read goes through GET /api/fundraise/file/<ticket>. A ticket is signed with the context key and names
//   the file, the purpose (view or download), the person and an expiry of 10 minutes; only an operation that has just
//   checked access issues one (store.mjs document.ticket; view.mjs doc.view and doc.download).
// - serve(): Range, Cache-Control: private, no-store, inline or attachment, nosniff, and a sandbox CSP on anything that is
//   not a PDF or an image. A watermarked PDF download is stamped with the viewer's email and the date (pdf-lib); stamped
//   copies are never stored.
import {createHash, createHmac, randomUUID, timingSafeEqual} from 'node:crypto'
import {check, uuid} from './rules.mjs'

export const TICKET_SECONDS = 600
// Stamping loads the whole PDF in memory; larger watermarked PDFs are view only (the service has 512 MiB in all).
export const STAMP_MAX_BYTES = 40 * 1024 * 1024
const MIME = {PDF: 'application/pdf', Word: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', Excel: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  PowerPoint: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', HTML: 'text/html', CSV: 'text/csv', Text: 'text/plain', File: 'application/octet-stream'}
const LEGACY = {doc: ['Word', 'application/msword'], xls: ['Excel', 'application/vnd.ms-excel'], ppt: ['PowerPoint', 'application/vnd.ms-powerpoint']}
const OOXML = {docx: 'Word', docm: 'Word', xlsx: 'Excel', xlsm: 'Excel', pptx: 'PowerPoint', pptm: 'PowerPoint'}
const ext = name => (/\.([a-z0-9]{1,5})$/i.exec(name || '')?.[1] || '').toLowerCase()
const starts = (b, ...sig) => sig.every((x, i) => b[i] === x)
const ascii = (b, n = 512) => new TextDecoder('latin1').decode(b.subarray(0, n))

// The type from the bytes. Returns {type, mime} or throws for SVG. The name's extension only tells apart the kinds of
// Office file, which share a container format.
export function sniff(head, name = '') {
  const b = head, e = ext(name), a = ascii(b).trimStart().toLowerCase()
  if (starts(b, 0x25, 0x50, 0x44, 0x46, 0x2d)) return {type: 'PDF', mime: MIME.PDF}
  if (starts(b, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return {type: 'Image', mime: 'image/png'}
  if (starts(b, 0xff, 0xd8, 0xff)) return {type: 'Image', mime: 'image/jpeg'}
  if (ascii(b, 6) === 'GIF87a' || ascii(b, 6) === 'GIF89a') return {type: 'Image', mime: 'image/gif'}
  if (ascii(b, 4) === 'RIFF' && ascii(b.subarray(8), 4) === 'WEBP') return {type: 'Image', mime: 'image/webp'}
  check(!(/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!doctype svg|<svg)/.test(a) || /<svg[\s>]/.test(a) && !/<html/.test(a)), 'SVG files are not accepted: they can carry scripts. Upload a PDF or PNG instead.', 415)
  if (starts(b, 0x50, 0x4b, 0x03, 0x04)) {
    const inside = ascii(b, 4096)
    const kind = OOXML[e] || (/word\//.test(inside) ? 'Word' : /xl\//.test(inside) ? 'Excel' : /ppt\//.test(inside) ? 'PowerPoint' : null)
    return kind ? {type: kind, mime: MIME[kind]} : {type: 'File', mime: MIME.File}
  }
  if (starts(b, 0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)) { const [type, mime] = LEGACY[e] || ['File', MIME.File]; return {type, mime} }
  if (/^(<!doctype html|<html|<head|<body)/.test(a)) return {type: 'HTML', mime: MIME.HTML}
  // Text: no NUL bytes and valid UTF-8 in what was read.
  const sample = b.subarray(0, Math.min(b.length, 8192))
  if (!sample.includes(0)) {
    try { new TextDecoder('utf-8', {fatal: true}).decode(sample.length < b.length ? sample.subarray(0, sample.length - 4) : sample)
      return e === 'csv' ? {type: 'CSV', mime: MIME.CSV} : {type: 'Text', mime: MIME.Text} } catch {}
  }
  return {type: 'File', mime: MIME.File}
}
export const viewableType = t => t === 'PDF' || t === 'Image'
const cleanName = n => String(n || 'file').replace(/[\u0000-\u001f\u007f\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || 'file'

// Streams an upload into storage. source: an async iterable of Uint8Array (a request body). Returns the file row.
export async function receive(db, storage, {workspace, by, name, source, max, example = false}) {
  check(uuid(workspace), 'Invalid workspace')
  const id = randomUUID(), hash = createHash('sha256'), target = storage.current, limit = Math.min(max ?? Infinity, target.limit)
  let size = 0, kind = null, head = new Uint8Array(0)
  // The first 4 KB are held back until the type is known, so an SVG is refused before anything is stored.
  async function* counted() {
    for await (const raw of source) {
      const c = raw instanceof Uint8Array ? raw : new Uint8Array(raw)
      size += c.length
      check(size <= limit, 'Files are limited to ' + Math.round(limit / 1048576) + ' MB each', 413)
      hash.update(c)
      if (!kind) {
        const joined = new Uint8Array(head.length + c.length); joined.set(head); joined.set(c, head.length); head = joined
        if (head.length < 4096) continue
        kind = sniff(head, name); yield head; continue
      }
      yield c
    }
    if (!kind) { kind = sniff(head, name); if (head.length) yield head }
  }
  let stored
  try { stored = await target.put(workspace, id, counted()) }
  catch (e) { await target.remove(workspace, {id, key: 'w/' + workspace + '/' + id, size}).catch(() => {}); throw e }
  check(size > 0, 'The file is empty')
  const row = {id, name: cleanName(name), type: kind.type, mime: kind.mime, size, sha256: hash.digest('hex'), backend: target.backend, key: stored.key}
  await db.transaction(q => q('INSERT INTO fundraise.file(workspace_id,id,name,type,mime,size,sha256,backend,key,uploaded_by,example) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
    [workspace, id, row.name, row.type, row.mime, size, row.sha256, row.backend, row.key, by, example]))
  return row
}
// Bytes already in memory (the example data, an assistant's attachment, a test).
export const fromBytes = b => (async function* () { yield b instanceof Uint8Array ? b : new Uint8Array(b) })()

// Tickets: base64url(JSON) + '.' + HMAC. who = 'm:<user id>' or 'v:<viewer session or email>'.
const b64 = s => Buffer.from(s).toString('base64url')
export function ticket(key, {workspace, file, purpose, who, name, stamp, track, ttl = TICKET_SECONDS, now = Date.now()}) {
  check(['view', 'download'].includes(purpose), 'Invalid purpose')
  const body = b64(JSON.stringify({w: workspace, f: file, p: purpose, u: who, n: name, s: stamp || undefined, t: track || undefined, e: Math.floor(now / 1000) + ttl}))
  return body + '.' + createHmac('sha256', key).update('fundraise-file-v1.' + body).digest('base64url')
}
export function readTicket(key, value, now = Date.now()) {
  const [body, sig] = String(value || '').split('.')
  check(body && sig && /^[\w-]+$/.test(body) && /^[\w-]+$/.test(sig), 'This link is not valid', 403)
  const want = createHmac('sha256', key).update('fundraise-file-v1.' + body).digest()
  // Compared as text: the last base64url character carries unused bits, so comparing decoded bytes would accept altered tickets.
  const got = Buffer.from(sig), exact = Buffer.from(want.toString('base64url'))
  check(got.length === exact.length && timingSafeEqual(got, exact), 'This link is not valid', 403)
  const t = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
  check(t.e * 1000 > now, 'This link has expired. Open the document again.', 410)
  return {workspace: t.w, file: t.f, purpose: t.p, who: t.u, name: t.n, stamp: t.s, track: t.t, expires: t.e}
}

// Range: 'bytes=a-b', 'bytes=a-', 'bytes=-n'. One range only; anything else is served whole.
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim())
  if (!m || (!m[1] && !m[2])) return null
  let start, end
  if (!m[1]) { start = Math.max(0, size - Number(m[2])); end = size - 1 }
  else { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1 }
  if (start > end || start >= size) return {unsatisfiable: true}
  return {start, end}
}
const disposition = (kind, name) => kind + '; filename="' + name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '') + '"; filename*=UTF-8\'\'' + encodeURIComponent(name)
const fileName = (name, type) => {
  const want = {PDF: 'pdf', Word: 'docx', Excel: 'xlsx', PowerPoint: 'pptx', HTML: 'html', CSV: 'csv', Text: 'txt'}[type]
  return want && !new RegExp('\\.' + want + '$', 'i').test(name) && !/\.[a-z0-9]{2,5}$/i.test(name) ? name + '.' + want : name
}

// The response for a ticket: {status, headers, body} with body an async iterable of Uint8Array (or null).
// who: the people the request comes from ('m:<user id>' for a signed-in team member, 'v:<email>' for a viewer); a ticket
// made for someone else is refused.
export async function serve(db, storages, key, value, {range, who, now = Date.now(), onServed} = {}) {
  const t = readTicket(key, value, now)
  check(!who || who.includes(t.who), 'This link is for someone else. Open the document again.', 403)
  const [file] = await db.transaction(q => q('SELECT * FROM fundraise.file WHERE workspace_id=$1 AND id=$2', [t.workspace, t.file]))
  check(file, 'This file is no longer available', 404)
  const size = Number(file.size), name = fileName(t.name || file.name, file.type)
  const headers = {'Content-Type': file.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    'Content-Disposition': disposition(t.purpose === 'view' ? 'inline' : 'attachment', name)}
  if (!viewableType(file.type)) headers['Content-Security-Policy'] = 'sandbox'
  // A watermarked PDF download: stamped whole, never by range, never stored.
  if (t.stamp && file.type === 'PDF' && t.purpose === 'download') {
    const chunks = []; for await (const c of storages.of(file).get(t.workspace, file)) chunks.push(c)
    const out = await stamp(Buffer.concat(chunks), t.stamp)
    await onServed?.(t, file)
    return {status: 200, headers: {...headers, 'Content-Length': String(out.length)}, body: (async function* () { yield out })()}
  }
  headers['Accept-Ranges'] = 'bytes'
  const r = parseRange(range, size)
  if (r?.unsatisfiable) return {status: 416, headers: {...headers, 'Content-Range': 'bytes */' + size}, body: null}
  if (r) {
    if (r.start === 0) await onServed?.(t, file)
    return {status: 206, headers: {...headers, 'Content-Range': 'bytes ' + r.start + '-' + r.end + '/' + size, 'Content-Length': String(r.end - r.start + 1)}, body: storages.of(file).get(t.workspace, file, r)}
  }
  await onServed?.(t, file)
  return {status: 200, headers: {...headers, 'Content-Length': String(size)}, body: storages.of(file).get(t.workspace, file)}
}

// The watermark: the viewer's email and the date, diagonally over every page, as the viewer draws it on screen.
export async function stamp(bytes, text) {
  const {PDFDocument, StandardFonts, rgb, degrees} = await import('pdf-lib')
  const pdf = await PDFDocument.load(bytes, {ignoreEncryption: true, updateMetadata: false})
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const line = String(text).replace(/[^\x20-\x7e]/g, '?').slice(0, 160)
  for (const page of pdf.getPages()) {
    const {width, height} = page.getSize(), size = Math.max(10, Math.min(width, height) / 28), w = font.widthOfTextAtSize(line, size)
    for (let i = 0; i < 4; i++) {
      const y = height * (0.2 + i * 0.22)
      page.drawText(line, {x: Math.max(8, (width - w * 0.75) / 2), y, size, font, color: rgb(0.45, 0.5, 0.48), opacity: 0.22, rotate: degrees(30)})
    }
  }
  return Buffer.from(await pdf.save())
}

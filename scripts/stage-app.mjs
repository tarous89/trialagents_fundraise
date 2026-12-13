// Installs this revision of Fundraise into a checkout of the Intel web app (tarous89/intel_agent_app), as Pipeline, CTIS,
// Outsource and Feasibility are: the server code under app/lib/fundraise, the routes, the worker and the built page under
// public/fundraise-assets, and the MCP server for Claude and ChatGPT under app/lib/fundraise/mcp. Copied from TrialAgents
// Feasibility's stage-app.mjs.
// Edits to Intel's own files are not a patch: each edit in integration/intel-app/edits.mjs is an exact search-and-replace
// that is checked (its text must be found once) and idempotent (an edit already made is recognised and skipped), so the
// script can run again on the same checkout.
//   npm run build && node scripts/stage-app.mjs /path/to/intel_agent_app
import {cp, mkdir, readFile, rm, writeFile, access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import path from 'node:path'
import {EDITS} from '../integration/intel-app/edits.mjs'
const target = process.argv[2]
if (!target) throw Error('Usage: node scripts/stage-app.mjs /path/to/intel_agent_app')
const host = path.resolve(target), src = path.resolve('integration/intel-app')
const exists = f => access(f).then(() => true, () => false)
const count = (s, part) => s.split(part).length - 1
import {readdir} from 'node:fs/promises'
const ASSETS = ['fundraise.html', 'fundraise.js', 'pdf.min.mjs', 'pdf.worker.min.mjs', 'fundraise-claude.html', ...(await access('dist/fundraise-chatgpt.html').then(() => ['fundraise-chatgpt.html'], () => []))]
for (const f of ASSETS) if (!(await exists('dist/' + f))) throw Error('dist/' + f + ' is missing: run npm run build first')

// 1. Edits to Intel's files: all checked before any is written, so a checkout that has moved on is left unchanged.
const plan = []
for (const e of EDITS) {
  const file = path.join(host, e.file)
  const text = (await exists(file)) ? await readFile(file, 'utf8') : (e.create ? '' : null)
  if (text === null) throw Error(e.file + ' is missing: ' + e.why)
  plan.push({e, file, text})
}
const out = new Map()
let made = 0
for (const {e, file, text} of plan) {
  const s = out.get(file) ?? text
  // Already made: its replacement is there (each replacement is written to be distinctive).
  if (s.includes(e.replace)) { out.set(file, s); continue }
  if (e.create && !s) { out.set(file, e.replace); made++; continue }
  const n = count(s, e.find)
  if (n !== 1) throw Error(e.file + ': expected the text once, found ' + n + ' times (' + e.why + '). Nothing was changed.')
  out.set(file, s.replace(e.find, () => e.replace)); made++
}
for (const [file, s] of out) { await mkdir(path.dirname(file), {recursive: true}); await writeFile(file, s) }

// 2. The server code, the shared code, the types and the adapter.
const lib = host + '/app/lib/fundraise'
await rm(lib, {recursive: true, force: true})
await cp('app/server', lib + '/server', {recursive: true})
await cp('app/shared', lib + '/shared', {recursive: true})
for (const f of ['types', 'store', 'view', 'billing', 'live', 'params', 'mail', 'storage', 'http']) await cp(src + '/types/' + f + '.d.mts', lib + '/server/' + f + '.d.mts')
await cp(src + '/adapter.ts', lib + '/adapter.ts')
// The MCP server sits beside server/ and shared/ there, so its imports of them move up one level less.
await mkdir(lib + '/mcp', {recursive: true})
for (const f of await readdir('mcp')) if (f.endsWith('.mjs')) await writeFile(lib + '/mcp/' + f, (await readFile('mcp/' + f, 'utf8')).replaceAll("'../app/shared/", "'../shared/").replaceAll("'../app/server/", "'../server/"))
await cp(src + '/types/mcp-http.d.mts', lib + '/mcp/http.d.mts')
const sha = execFileSync('git', ['rev-parse', 'HEAD']).toString().trim()
if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Could not read this repository\'s commit')
await writeFile(lib + '/SOURCE.md', 'Vendored from https://github.com/tarous89/trialagents_fundraise at ' + sha + ' by scripts/stage-app.mjs. Edit it there, not here.\n')

// 3. Routes, the worker and the built page (with pdf.js, which renders documents in the page). Old assets are replaced.
await cp(src + '/app', host + '/app', {recursive: true})
await cp(src + '/tests', host + '/tests', {recursive: true})
await cp(src + '/worker.mjs', host + '/scripts/fundraise-worker.mjs')
await rm(host + '/public/fundraise-assets', {recursive: true, force: true})
await mkdir(host + '/public/fundraise-assets', {recursive: true})
for (const f of ASSETS) await cp('dist/' + f, host + '/public/fundraise-assets/' + f)
console.log('Staged into', host, '(' + EDITS.length + ' edits checked, ' + made + ' made)')

// Step 12: each host's text names only that host. Claude's tools, instructions and panel never mention ChatGPT (or
// OpenAI), and ChatGPT's never mention Claude (or Anthropic). The website names both, as it offers both.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {toolListFor, instructionsFor} from '../mcp/tools.mjs'

const others = {Claude: /ChatGPT|OpenAI|\bGPT\b/, ChatGPT: /Claude|Anthropic/}
// Every string the model or the user sees in a tool list (names of the openai/* metadata keys aside).
function strings(x, out = []) {
  if (typeof x === 'string') out.push(x)
  else if (Array.isArray(x)) x.forEach(v => strings(v, out))
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) strings(v, out)
  return out
}

test('tools and instructions name only their own host', () => {
  for (const host of ['Claude', 'ChatGPT']) {
    const text = [instructionsFor(host), ...strings(toolListFor(host))].filter(s => !/^openai\//.test(s))
    const bad = text.filter(s => others[host].test(s))
    assert.deepEqual(bad, [], host + ' text names another host')
    assert.ok(instructionsFor(host).includes(host === 'Claude' ? 'Claude' : 'ChatGPT') || host === 'Claude', host)
  }
})

test('each panel names only its own host; the website offers both', async () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/build.mjs', import.meta.url))])
  const read = name => readFile(new URL('../dist/' + name, import.meta.url), 'utf8')
  const claude = await read('fundraise-claude.html'), chatgpt = await read('fundraise-chatgpt.html'), web = await read('fundraise.js')
  assert.ok(!others.Claude.test(claude), 'the Claude panel names another host')
  assert.ok(!others.ChatGPT.test(chatgpt), 'the ChatGPT panel names another host')
  assert.ok(claude.includes('FUNDRAISE_ASSISTANTS=["Claude"]') && chatgpt.includes('FUNDRAISE_ASSISTANTS=["ChatGPT"]'))
  assert.ok(/Claude/.test(web) && /ChatGPT/.test(web), 'the website offers both assistants')
})

test('each plugin package names only its own host', async () => {
  const {readdir} = await import('node:fs/promises')
  for (const [dir, other] of [['claude', others.Claude], ['chatgpt', others.ChatGPT]]) {
    const base = new URL('../plugins/' + dir + '/', import.meta.url)
    for (const name of await readdir(base, {recursive: true})) {
      if (/\.png$/.test(name) || !/\.(md|json)$/.test(name)) continue
      assert.ok(!other.test(await readFile(new URL(name, base), 'utf8')), dir + '/' + name + ' names another host')
    }
  }
})

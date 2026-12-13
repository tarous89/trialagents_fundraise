// The assistants can do every action a team member can do in the app (ASSISTANTS.md › Everything a team member can do):
// every operation of the team store is reached by a tool action, except those that need the person themselves (paying,
// their own account) and the panel's own internals, which the panel runs through its app-only tool. A new operation
// without an action fails here.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const EXCEPTIONS = {
  'billing.checkout': 'payment details are entered by the person (the panel opens Billing on the website)',
  'billing.portal': 'the same',
  'account.read': 'the person\'s own TrialAgents account',
  'account.save': 'the same',
  'screen.save': 'the panel reports its own screen (read_fundraise screen reads it)',
  'activity.latest': 'the panel\'s live updates',
  'file.ticket': 'downloading a file happens in the panel',
}
test('every team operation has a tool action, apart from the listed exceptions', async () => {
  const store = await readFile(new URL('../app/server/store.mjs', import.meta.url), 'utf8')
  const tools = await readFile(new URL('../mcp/tools.mjs', import.meta.url), 'utf8') + await readFile(new URL('../mcp/http.mjs', import.meta.url), 'utf8')
  const ops = new Set(['bootstrap', 'logs', ...[...store.matchAll(/case '([a-z]+\.[a-zA-Z.]+)'/g), ...store.matchAll(/op === '([a-z]+\.[a-zA-Z.]+)'/g)].map(m => m[1])])
  const missing = [...ops].filter(op => !tools.includes("'" + op + "'") && !EXCEPTIONS[op]).sort()
  assert.deepEqual(missing, [], 'operations without a tool action')
  assert.ok(ops.size > 70, 'the store\'s operations were found (' + ops.size + ')')
  for (const op of Object.keys(EXCEPTIONS)) assert.ok(ops.has(op), op + ' is still an operation')
})

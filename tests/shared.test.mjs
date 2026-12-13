// The shared modules (app/shared/): access and CDA status, activity and attention, audiences, and the sanitiser.
// Checked against the prototype's fixture, so the prototype and the production app compute the same labels.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import '../app/shared/access.js'
import '../app/shared/activity.js'
import '../app/shared/audience.js'
import '../app/shared/sanitize.js'
const AX = globalThis.FUNDRAISE_ACCESS, AC = globalThis.FUNDRAISE_ACTIVITY, AU = globalThis.FUNDRAISE_AUDIENCE, SN = globalThis.FUNDRAISE_SANITIZE
export async function fixture() {
  const window = {}
  new Function('window', await readFile(new URL('../prototype/src/data.js', import.meta.url), 'utf8'))(window)
  return structuredClone(window.FUNDRAISE_FIXTURE)
}

test('recipientsOf: whole organisations, exclusions, contacts added later, archived and email-less contacts', async () => {
  const D = await fixture()
  const targets = D.segments.find(g => g.name === 'Series A targets')
  // Northpeak whole minus Sara; Halden and Aster whole.
  assert.deepEqual(AU.membersOf(D, targets).sort(), ['c1', 'c2', 'c4', 'c5', 'c7'].sort())
  // A contact added to Halden later is included; an excluded one is not.
  D.contacts.push({id: 'c99', org: 'o2', first: 'New', last: 'Person', title: '', email: 'new@haldenbio.example', phone: '', statuses: []})
  let r = AU.recipientsOf(D, {segments: [targets.id]})
  assert.ok(r.to.some(c => c.id === 'c99'))
  assert.ok(!r.to.some(c => c.id === 'c3'))
  // Archived contacts and contacts without an email are left out and reported.
  D.contacts.find(c => c.id === 'c99').archived = true
  D.contacts.find(c => c.id === 'c7').email = ''
  r = AU.recipientsOf(D, {segments: [targets.id], contacts: ['c13'], excluded: ['c1']})
  assert.deepEqual(r.to.map(c => c.id).sort(), ['c13', 'c2', 'c4', 'c5'].sort())
  assert.deepEqual(r.left.map(c => c.id).sort(), ['c7', 'c99'])
  // Everyone, organisations and segments of a contact.
  assert.equal(AU.recipientsOf(D, {everyone: true}).to.length, D.contacts.filter(c => c.email && !c.archived).length)
  assert.deepEqual(AU.segmentsOfContact(D, D.contacts.find(c => c.id === 'c3')).map(g => g.name), [])
  assert.deepEqual(AU.segmentsOfContact(D, D.contacts.find(c => c.id === 'c1')).map(g => g.name).sort(), ['Board', 'Series A targets'])
})

test('accessOf: every status, in the order of the rule, and the best access of an organisation', async () => {
  const D = await fixture(), s = id => D.shares.find(x => x.id === id), a = id => AX.accessOf(D, s(id))
  assert.equal(a('s13'), 'Revoked')
  assert.equal(a('s3'), 'Ending soon') // ends today, never opened
  assert.equal(a('s2'), 'Ending soon') // ends today
  assert.equal(a('s8'), 'CDA pending') // Halden's CDA is Returned, not Final
  assert.equal(a('s5'), 'Opened') // Northpeak Final, ends in 8 days
  assert.equal(a('s10'), 'Opened')
  assert.equal(a('s4'), 'Invited')
  s('s10').ends = '2026-12-11'; assert.equal(a('s10'), 'Ended')
  D.rooms.find(r => r.id === 'r3').closed = '2026-12-12'; assert.equal(a('s10'), 'Closed')
  // A share for which the user unticked the carried CDA skips it.
  s('s8').skipCda = true; assert.equal(a('s8'), 'Opened')
  // Ending soon: 7 days or less.
  s('s5').ends = '2026-12-19'; assert.equal(a('s5'), 'Ending soon')
  s('s5').ends = '2026-12-20'; assert.equal(a('s5'), 'Opened')
  assert.equal(AX.cdaStatus(D.cdas.find(c => c.org === 'o1')), 'Final')
  assert.equal(AX.cdaStatus(D.cdas.find(c => c.org === 'o2')), 'Returned')
  assert.equal(AX.cdaStatus({sent: '2026-12-01', downloaded: '2026-12-02'}), 'Downloaded')
  assert.equal(AX.cdaStatus({sent: '2026-12-01'}), 'Sent')
  assert.equal(AX.cdaStatus(null), '')
  const best = AX.bestAccess(D, D.shares.filter(x => x.room === 'r2' && ['c1', 'c2', 'c3'].includes(x.contact)))
  assert.equal(best.count, 3); assert.equal(best.opened, 3)
})

test('activity: latest event, attention and engagement from the records', async () => {
  const D = await fixture()
  const all = AC.events(D)
  assert.ok(all.every((e, i) => !i || all[i - 1].date >= e.date))
  const northpeak = AC.latestOf(D, 'org', 'o1', all)
  assert.equal(northpeak.date, '2026-12-11')
  assert.match(northpeak.text, /^Viewed /)
  assert.equal(AC.latestOf(D, 'contact', 'c15', all).text, 'Access to Series A diligence revoked')
  const att = AC.attention(D, AX)
  const kinds = att.map(x => x.kind)
  assert.ok(kinds.includes('question') && kinds.includes('cda') && kinds.includes('access') && kinds.includes('step') && kinds.includes('update'))
  assert.equal(att.filter(x => x.kind === 'question').length, 2)
  assert.deepEqual(att.find(x => x.kind === 'cda').action, ['Mark fully signed', 'cda-final', 'o2'])
  assert.ok(att.some(x => x.kind === 'step' && x.org === 'o2' && /overdue/.test(x.what)))
  const eng = AC.engagement(D)
  assert.equal(eng[0].k, 'o1')
  assert.ok(eng.every((x, i) => !i || eng[i - 1].secs >= x.secs))
  // Labels: viewable, next step, new.
  assert.equal(AC.viewable('PDF'), true); assert.equal(AC.viewable('Image'), true); assert.equal(AC.viewable('Word'), false)
  assert.equal(AC.nextLabel({date: '2026-12-10'}, '2026-12-12'), 'Overdue')
  assert.equal(AC.nextLabel({date: '2026-12-12'}, '2026-12-12'), 'Due today')
  assert.equal(AC.nextLabel({date: '2026-12-13'}, '2026-12-12'), '')
  const deck = D.documents.find(d => d.id === 'd1')
  assert.equal(AC.newLabel(deck, '2026-12-01'), 'New version')
  assert.equal(AC.newLabel(deck, '2026-12-10'), '')
  assert.equal(AC.newLabel(D.documents.find(d => d.id === 'd9'), '2026-12-01'), 'New')
})

// A hostile corpus: nothing that runs script, loads a frame or styles the page survives.
const HOSTILE = [
  '<script>alert(1)</script>', '<SCRIPT SRC=//x.example/x.js></SCRIPT>', '<img src=x onerror=alert(1)>', '<img src="javascript:alert(1)">',
  '<a href="javascript:alert(1)">x</a>', '<a href="JaVaScRiPt:alert(1)">x</a>', '<a href="java&#x09;script:alert(1)">x</a>', '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href=" javascript:alert(1)">x</a>', '<a href="vbscript:msgbox(1)">x</a>', '<a href="data:text/html,<script>alert(1)</script>">x</a>',
  '<svg onload=alert(1)><circle/></svg>', '<svg><script>alert(1)</script></svg>', '<math><mtext><script>alert(1)</script></mtext></math>',
  '<iframe src="https://x.example"></iframe>', '<object data="x.swf"></object>', '<embed src="x">', '<style>body{background:url(javascript:alert(1))}</style>',
  '<p style="background:expression(alert(1))">x</p>', '<div style="width: expression(alert(1))">x</div>', '<p onclick="alert(1)">x</p>', '<p ONMOUSEOVER=alert(1)>x</p>',
  '<body onload=alert(1)>', '<form action="https://x.example"><input name=a></form>', '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
  '<base href="javascript:alert(1)//">', '<link rel=stylesheet href="https://x.example/x.css">', '<template><script>alert(1)</script></template>',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>', '<img src="data:image/svg+xml;base64,PHN2Zz4=">', '<a href="//x.example">x</a>',
  '<<script>script>alert(1)<</script>/script>', '<p>a<!--<script>alert(1)</script>-->b</p>', '<img """><script>alert(1)</script>">', '<a href=https://ok.example onfocus=alert(1) autofocus>x</a>',
  '<table background="javascript:alert(1)"><tr><td>x</td></tr></table>', '<textarea><script>alert(1)</script></textarea>', '<button formaction=javascript:alert(1)>x</button>',
]
test('sanitize: a hostile corpus is neutralised; the prototype’s written updates keep their structure', async () => {
  for (const h of HOSTILE) {
    const out = SN.sanitize(h)
    assert.doesNotMatch(out, /<script|<svg|<math|<iframe|<object|<embed|<style|<form|<meta|<base|<link|<template|<textarea|<button|<input/i, h + ' → ' + out)
    assert.doesNotMatch(out, /\son\w+\s*=|javascript:|vbscript:|expression\(|style=|data:text|data:image\/svg|href="\/\//i, h + ' → ' + out)
    // Sanitising again changes nothing: the output is already in its final form.
    assert.equal(SN.sanitize(out), out, h)
  }
  assert.equal(SN.sanitize('<p>a<!--x-->b</p>'), '<p>ab</p>')
  assert.equal(SN.sanitize('<p>Tom &amp; Jerry < 3</p>'), '<p>Tom &amp; Jerry &lt; 3</p>')
  assert.equal(SN.sanitize('<a href="https://ok.example/x?a=1&amp;b=2">ok</a>'), '<a href="https://ok.example/x?a=1&amp;b=2" rel="noopener noreferrer" target="_blank">ok</a>')
  assert.equal(SN.sanitize('<ul><li>one<li>two</ul>'), '<ul><li>one<li>two</li></li></ul>')
  assert.equal(SN.sanitize('<h3>Unclosed'), '<h3>Unclosed</h3>')
  assert.equal(SN.sanitize('<td colspan="2" onclick=x>a</td>'), '<td colspan="2">a</td>')
  assert.equal(SN.sanitize('<img src="https://img.example/a.png" alt="A">'), '<img src="https://img.example/a.png" alt="A">')
  assert.throws(() => SN.sanitize('<p>' + 'x'.repeat(200) + '</p>', {max: 100}), /too long/)
  const D = await fixture()
  for (const u of D.updates.filter(u => u.body)) {
    const out = SN.sanitize(u.body)
    assert.equal(out, u.body, u.title)
  }
  assert.match(SN.textOf(D.updates[0].body), /^Highlights\nLB-201/)
})

// Screenshots every main screen at three widths and reports page errors and horizontal overflow.
// Usage: node capture.cjs [outDir]   (needs Playwright with Chromium; build first with node build.mjs)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const file = path.join(__dirname, 'dist', 'index.html');
const out = process.argv[2] || path.join(__dirname, 'shots');
const HASHES = ['overview', 'investors', 'contacts', 'board', 'org-o1', 'updates', 'update-u3', 'update-u1', 'documents',
  'rooms', 'room-r2-documents', 'room-r2-people', 'room-r2-activity', 'room-r2-questions', 'room-r2-setup',
  'setup-app', 'setup-statuses', 'setup-team', 'setup-notifications', 'setup-emails', 'setup-billing',
  'viewer-s8', 'viewer-s8-in'];
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const problems = [];
  for (const w of [1440, 1100, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } });
    p.on('pageerror', e => problems.push(`${w} pageerror ${e.message}`));
    p.on('console', m => { if (m.type() === 'error') problems.push(`${w} console ${m.text()}`); });
    for (const h of HASHES) {
      await p.goto('file://' + file + '#' + h);
      await p.reload();
      await p.waitForTimeout(250);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 1) problems.push(`${w} #${h} overflows by ${over}px`);
      await p.screenshot({ path: path.join(out, `${w}_${h}.png`) });
    }
    await p.close();
  }
  await b.close();
  console.log(problems.join('\n') || 'no errors, no overflow');
})();

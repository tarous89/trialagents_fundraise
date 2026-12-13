// Written updates and welcome messages: an allowlist of tags and attributes (PRODUCTION.md › Security notes). Runs on
// the server on every save, and in the browser before anything written is shown, so the editor is never the only
// guard. It does not use the DOM: the input is tokenised, and only allowed tags and attributes are written back out,
// with every text and attribute value escaped again. Anything unknown is dropped; the content of script, style,
// SVG, MathML, iframe, object, template and the like is dropped with it.
(() => {
const TAGS = new Set(['h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'small', 'sub', 'sup', 'ul', 'ol', 'li', 'blockquote',
  'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'span', 'code', 'pre']);
const VOID = new Set(['br', 'hr', 'img']);
// Elements dropped with everything inside them.
const DROP = new Set(['script', 'style', 'svg', 'math', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'template', 'noscript', 'noembed', 'noframes',
  'xmp', 'plaintext', 'textarea', 'select', 'option', 'title', 'head', 'canvas', 'video', 'audio', 'form', 'button', 'input', 'link', 'meta', 'base']);
const ATTRS = {a: ['href', 'title'], img: ['src', 'alt', 'width', 'height'], th: ['colspan', 'rowspan'], td: ['colspan', 'rowspan'], ol: ['start']};
const E = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
// Character references decoded once, so an attribute value is checked as the browser would read it.
const NAMED = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', colon: ':', tab: '\t', newline: '\n', sol: '/', lpar: '(', rpar: ')'};
const decode = s => String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (m, x) => {
  if (x[0] === '#') { const n = x[1] === 'x' || x[1] === 'X' ? parseInt(x.slice(2), 16) : parseInt(x.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''; }
  return NAMED[x.toLowerCase()] ?? m;
});
// Links: http, https and mailto only, or a path on the same page. Images: https or a small inline raster image.
function safeUrl(value, kind) {
  const v = decode(value).replace(/[\u0000-\u0020\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g, '');
  if (kind === 'src') return /^https:\/\//i.test(v) || /^data:image\/(png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(v) ? v : null;
  if (/^(https?:|mailto:)/i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  return /^(#|\/[^/\\])/.test(v) ? v : null;
}
const number = v => /^\d{1,4}$/.test(String(v).trim()) ? String(v).trim() : null;

// Tokens: text, a start tag with its attributes, an end tag, or a comment or declaration (dropped).
function* tokens(html) {
  const s = String(html ?? '');
  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) { yield {text: s.slice(i)}; return; }
    if (lt > i) yield {text: s.slice(i, lt)};
    if (s.startsWith('<!--', lt)) { const end = s.indexOf('-->', lt + 4); i = end < 0 ? s.length : end + 3; continue; }
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)/.exec(s.slice(lt, lt + 64));
    if (!m) {
      if (/^<[!?\/]/.test(s.slice(lt, lt + 2))) { const end = s.indexOf('>', lt); i = end < 0 ? s.length : end + 1; continue; }
      yield {text: '<'}; i = lt + 1; continue;
    }
    // Attributes up to the closing '>', honouring quotes.
    let j = lt + m[0].length, attrs = [], selfClose = false;
    for (;;) {
      while (j < s.length && /[\s/]/.test(s[j])) { if (s[j] === '/') selfClose = true; j++; }
      if (j >= s.length) break;
      if (s[j] === '>') { j++; break; }
      selfClose = false;
      const n = /^[^\s/>=]+/.exec(s.slice(j)); if (!n) { j++; continue; }
      const name = n[0].toLowerCase(); j += n[0].length;
      while (j < s.length && /\s/.test(s[j])) j++;
      let value = '';
      if (s[j] === '=') {
        j++; while (j < s.length && /\s/.test(s[j])) j++;
        if (s[j] === '"' || s[j] === "'") { const q = s[j], end = s.indexOf(q, j + 1); value = s.slice(j + 1, end < 0 ? s.length : end); j = end < 0 ? s.length : end + 1; }
        else { const v = /^[^\s>]*/.exec(s.slice(j))[0]; value = v; j += v.length; }
      }
      attrs.push([name, value]);
    }
    i = j;
    yield {tag: m[2].toLowerCase(), end: Boolean(m[1]), attrs, selfClose};
  }
}

function sanitize(html, {max = 100000} = {}) {
  const out = [], open = [];
  let drop = null;
  for (const t of tokens(html)) {
    if (drop) { if (t.tag === drop && t.end) drop = null; continue; }
    if (t.text != null) { out.push(E(decode(t.text))); continue; }
    if (DROP.has(t.tag)) { if (!t.end && !t.selfClose && !VOID.has(t.tag)) drop = t.tag; continue; }
    if (!TAGS.has(t.tag)) continue;
    if (t.end) {
      const at = open.lastIndexOf(t.tag);
      if (at < 0) continue;
      while (open.length > at) out.push('</' + open.pop() + '>');
      continue;
    }
    const keep = [];
    for (const [name, value] of t.attrs) {
      if (!(ATTRS[t.tag] || []).includes(name)) continue;
      const v = name === 'href' ? safeUrl(value, 'href') : name === 'src' ? safeUrl(value, 'src') : ['colspan', 'rowspan', 'width', 'height', 'start'].includes(name) ? number(decode(value)) : decode(value).slice(0, 300);
      if (v != null) keep.push(name + '="' + E(v) + '"');
    }
    if (t.tag === 'img' && !keep.some(a => a.startsWith('src='))) continue;
    if (t.tag === 'a') keep.push('rel="noopener noreferrer"', 'target="_blank"');
    out.push('<' + t.tag + (keep.length ? ' ' + keep.join(' ') : '') + '>');
    if (!VOID.has(t.tag)) open.push(t.tag);
  }
  while (open.length) out.push('</' + open.pop() + '>');
  const result = out.join('');
  if (result.length > max) throw Object.assign(new Error('The text is too long (up to ' + max.toLocaleString('en') + ' characters)'), {status: 400});
  return result;
}
// The text of written content, for search, the assistants and plain-text email parts.
const textOf = html => decode(sanitize(html).replace(/<(br|\/p|\/h[2-4]|\/li|\/tr)>/g, '\n').replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();

const api = {sanitize, textOf, safeUrl, TAGS: [...TAGS]};
if (typeof window !== 'undefined') window.FUNDRAISE_SANITIZE = api;
if (typeof globalThis !== 'undefined') globalThis.FUNDRAISE_SANITIZE = api;
})();

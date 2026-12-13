// The text of a document, for the assistants (part B) and search: PDFs through pdf.js (bundled, no CDN, no worker
// thread), HTML and written updates through the sanitiser, plain text and CSV as they are. Anything else has no text.
// Documents are data to the assistants, never instructions (ASSISTANTS.md); a long text is cut and says so.
import '../shared/sanitize.js'
const SN = globalThis.FUNDRAISE_SANITIZE
export const TEXT_LIMIT = 200000

export async function extractText(bytes, type, {limit = TEXT_LIMIT} = {}) {
  let text = ''
  if (type === 'PDF') {
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
    const doc = await pdfjs.getDocument({data: new Uint8Array(bytes), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0}).promise
    try {
      for (let n = 1; n <= doc.numPages && text.length < limit; n++) {
        const page = await doc.getPage(n), content = await page.getTextContent()
        text += content.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+\n/g, '\n').trim() + '\n\n'
      }
    } finally { await doc.destroy() }
  } else if (type === 'HTML') text = SN.textOf(new TextDecoder().decode(bytes))
  else if (type === 'Text' || type === 'CSV') text = new TextDecoder().decode(bytes)
  else return {text: '', truncated: false, extractable: false}
  text = text.trim()
  return {text: text.slice(0, limit), truncated: text.length > limit, extractable: true}
}

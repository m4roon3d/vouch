/** Reads the text out of a CV file, in the browser. The file never leaves the device. */
export async function textFromFile(file: File): Promise<string> {
  const n = file.name.toLowerCase()
  if (n.endsWith('.pdf') || file.type === 'application/pdf') return pdfText(new Uint8Array(await file.arrayBuffer()))
  if (n.endsWith('.docx')) {
    const mammoth = await import('mammoth')
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
    return htmlText(value)
  }
  if (n.endsWith('.txt') || n.endsWith('.md') || file.type.startsWith('text/')) return file.text()
  if (n.endsWith('.doc')) throw new Error('Old .doc files can\'t be read. Save it as .docx or PDF and try again.')
  throw new Error('Use a PDF, .docx or text file.')
}
export function htmlText(html: string): string {
  return html.replace(/<li[^>]*>/g, '\n• ').replace(/<br\s*\/?>/g, '\n').replace(/<\/t[dh]>/g, ' | ').replace(/<\/(p|h\d|li|tr|table|ul|ol)>/g, '\n').replace(/\t/g, '   ')
    .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/•\s*\n+/g, '• ').replace(/( \| )+\n/g, '\n')
}
export async function pdfjs() {
  const lib = await import('pdfjs-dist')
  if (!lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  return lib
}
interface Item { str: string; transform: number[]; width: number; height: number }
export async function pdfText(data: Uint8Array): Promise<string> {
  const lib = await pdfjs(), doc = await lib.getDocument({ data }).promise
  const out: string[] = []
  for (let i = 1; i <= doc.numPages; i++) out.push(pageText((await (await doc.getPage(i)).getTextContent()).items as Item[]))
  await doc.loadingTask.destroy()
  const t = out.join('\n')
  if (t.replace(/\s/g, '').length < 80) throw new Error('This PDF is a picture of a CV, so there is no text to read. Use the original file, or paste the text.')
  return t
}
/** Groups text pieces into lines by height on the page, keeping wide gaps so dates on the right stay separate. */
export function pageText(items: Item[]): string {
  const rows: { y: number; h: number; it: Item[] }[] = []
  for (const it of items) {
    if (!it.str || !it.transform) continue
    const y = it.transform[5], h = Math.abs(it.transform[3]) || it.height || 10
    if (!it.str.trim() && it.width < 1) continue
    const r = rows.find(r => Math.abs(r.y - y) < Math.max(2, Math.min(r.h, h) * 0.4))
    if (r) r.it.push(it); else rows.push({ y, h, it: [it] })
  }
  return rows.sort((a, b) => b.y - a.y).map(r => {
    r.it.sort((a, b) => a.transform[4] - b.transform[4])
    let s = '', x = -1
    for (const it of r.it) {
      const gap = x < 0 ? 0 : it.transform[4] - x
      if (x >= 0) s += gap > r.h * 2 ? '    ' : gap > r.h * 0.15 && !s.endsWith(' ') && !it.str.startsWith(' ') ? ' ' : ''
      s += it.str; x = it.transform[4] + it.width
    }
    return s.trimEnd()
  }).join('\n')
}

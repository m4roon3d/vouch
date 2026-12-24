import { useEffect, useRef, useState } from 'react'
import { pageText, pdfjs } from '../lib/extract'
import type { ResolvedCv } from '../lib/resolve'
import type { MasterCv } from '../lib/types'

export interface Made { blob: Blob; pages: number; unread: string[] }
const squash = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase()

/** Draws the real PDF, then reads it back the way screening software would. */
export function Preview({ r, cv, onMade }: { r: ResolvedCv; cv: MasterCv; onMade: (m: Made) => void }) {
  const box = useRef<HTMLDivElement>(null), run = useRef(0), [state, setState] = useState<'busy' | 'ok' | 'bad'>('busy')
  const key = JSON.stringify([r, cv.template, cv.accent, cv.size, cv.country])
  useEffect(() => {
    const me = ++run.current; setState('busy')
    const t = setTimeout(async () => {
      try {
        const [{ makePdf }, lib] = await Promise.all([import('../lib/pdf'), pdfjs()])
        const blob = await makePdf(r, cv)
        if (me !== run.current) return
        const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
        const cans: HTMLCanvasElement[] = []; let text = '', raw = ''
        for (let i = 1; i <= doc.numPages; i++) {
          const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 1.8 }), c = document.createElement('canvas')
          c.width = vp.width; c.height = vp.height; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `CV page ${i} of ${doc.numPages}`)
          await pg.render({ canvas: c, viewport: vp }).promise; cans.push(c)
          const items = (await pg.getTextContent()).items
          text += pageText(items as never) + '\n'; raw += items.map(x => 'str' in x ? x.str : '').join(' ')
        }
        const pages = doc.numPages; await doc.loadingTask.destroy()
        if (me !== run.current) return
        // Software reads either line by line or in the file's own order. Text that wraps beside a date is whole only in the second.
        const flat = squash(text) + '\n' + squash(raw), must = [r.name, ...r.contact, ...r.blocks.flatMap(b => [b.title, ...('entries' in b ? b.entries.flatMap(e => [e.entry.title, e.entry.org]) : 'skills' in b ? b.skills : [])])].filter(Boolean)
        box.current?.replaceChildren(...cans); setState('ok')
        onMade({ blob, pages, unread: must.filter(m => !flat.includes(squash(m))) })
      } catch (e) { console.error(e); if (me === run.current) setState('bad') }
    }, 450)
    return () => clearTimeout(t)
  }, [key]) // eslint-disable-line
  return <div className={'paper ' + state} aria-busy={state === 'busy'}>{state === 'bad' && <p className="pencil" role="alert">The preview couldn't be drawn. Your work is saved. Reload the page to try again.</p>}<div ref={box} /></div>
}

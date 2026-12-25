import { useEffect, useRef, useState } from 'react'
import { pdfjs } from '../lib/extract'
import type { ResolvedCv } from '../lib/resolve'
import { LOOKS } from '../lib/templates'
import type { MasterCv, TemplateId } from '../lib/types'

const ORDER: TemplateId[] = ['plain', 'director', 'ledger', 'tint', 'classic', 'banner', 'margin', 'timeline', 'executive', 'bold', 'monogram', 'compact', 'sidebar', 'duo', 'panel']
/** Every template drawn with the person's own CV, one after another so the page stays quick. */
export function Templates({ r, cv, set }: { r: ResolvedCv; cv: MasterCv; set: (t: TemplateId) => void }) {
  const [pics, setPics] = useState<Partial<Record<TemplateId, string>>>({}), run = useRef(0), key = JSON.stringify([r, cv.accent, cv.size, cv.country])
  useEffect(() => {
    const me = ++run.current, wait = setTimeout(async () => {
      const [{ makePdf }, lib] = await Promise.all([import('../lib/pdf'), pdfjs()])
      for (const t of [cv.template, ...ORDER.filter(x => x !== cv.template)]) {
        if (me !== run.current) return
        try {
          const doc = await lib.getDocument({ data: new Uint8Array(await (await makePdf(r, { ...cv, template: t })).arrayBuffer()) }).promise, pg = await doc.getPage(1), vp = pg.getViewport({ scale: 0.62 }), c = document.createElement('canvas')
          c.width = vp.width; c.height = vp.height; await pg.render({ canvas: c, viewport: vp }).promise; await doc.loadingTask.destroy()
          if (me === run.current) setPics(p => ({ ...p, [t]: c.toDataURL('image/png') }))
        } catch (e) { console.error(e) }
      }
    }, 500)
    return () => { clearTimeout(wait); run.current++ }
  }, [key]) // eslint-disable-line
  const warn = LOOKS[cv.template].warn
  return <fieldset><legend>Template</legend><div className="tpls">{ORDER.map(k => <label key={k} className="tpl"><input type="radio" name="tpl" checked={cv.template === k} onChange={() => set(k)} /><i>{pics[k] && <img src={pics[k]} alt="" />}</i><b>{LOOKS[k].label}</b><span>{LOOKS[k].note}</span></label>)}</div>
    {warn && <p className="pencil">{warn}</p>}</fieldset>
}

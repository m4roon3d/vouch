import { useTheme } from '../lib/theme'
/** Engraved patterns for the certificate look, drawn the way security printing is: one curve, turned many times. */
export const Rosette = () => <svg className="rosette" viewBox="0 0 1100 1100" aria-hidden><g fill="none" stroke="currentColor">{Array.from({ length: 48 }, (_, i) => <ellipse key={i} cx="550" cy="550" rx="530" ry="190" transform={`rotate(${i * 3.75} 550 550)`} />)}</g></svg>
const wave = (k: number) => 'M' + Array.from({ length: 71 }, (_, i) => `${i * 10} ${(17 + 16 * Math.sin(i * 10 / 38 + k * Math.PI * 2 / 7)).toFixed(1)}`).join(' L')
export const Band = () => <svg className="band" viewBox="0 0 700 34" preserveAspectRatio="none" aria-hidden><g fill="none" stroke="currentColor">{Array.from({ length: 7 }, (_, k) => <path key={k} d={wave(k)} />)}</g></svg>
const Ring = ({ n }: { n: number }) => <svg className="ring" viewBox="0 0 132 132" aria-hidden><circle cx="66" cy="66" r="57" /><circle className="arc" cx="66" cy="66" r="57" strokeDasharray={`${n * 3.581} 358.1`} transform="rotate(-90 66 66)" /><text x="66" y="82">{n}</text></svg>
const Seal = ({ n }: { n: number }) => <svg className="seal" viewBox="0 0 170 170" aria-hidden><g>{Array.from({ length: 12 }, (_, i) => <ellipse key={i} cx="85" cy="85" rx="82" ry="66" transform={`rotate(${15 * i} 85 85)`} />)}</g><circle cx="85" cy="85" r="56" /><text x="85" y="104">{n}</text></svg>
export function Score({ n, label, big }: { n: number | null; label: string; big?: boolean }) {
  const t = useTheme(), art = big && n !== null && t !== 'proof'
  return <div className={'score' + (big ? ' big' : '') + (art ? ' art' : '')} role="group" aria-label={`${label}: ${n ?? 'not scored yet'}`}>
    {art ? t === 'night' ? <Ring n={n} /> : <Seal n={n} /> : <b>{n ?? '–'}</b>}<span>{label}</span>{!art && <i aria-hidden style={{ ['--v' as string]: (n ?? 0) + '%' }} />}</div>
}

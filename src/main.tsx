import { createRoot } from 'react-dom/client'
import './ui/style.css'
import { App } from './ui/App'
import { start } from './lib/store'
import { applyTheme } from './lib/theme'
import { fromShare } from './lib/tracker'
start(); applyTheme()
// Android's share menu opens vouch with the job in the address. Move it into the page and tidy the address.
const shared = location.search && fromShare(new URLSearchParams(location.search))
if (shared) history.replaceState(null, '', location.pathname + '#/save/' + encodeURIComponent(JSON.stringify(shared)))
createRoot(document.getElementById('root')!).render(<App />)

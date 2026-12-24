import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk'
import './ui/style.css'
import { App } from './ui/App'
import { start } from './lib/store'
void start()
createRoot(document.getElementById('root')!).render(<App />)

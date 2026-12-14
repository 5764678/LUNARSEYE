import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import { App } from './App'

/**
 * The page is built by React after `load`, so the browser's own scroll to a #fragment (a shared deep link such as
 * /#missions) found an empty document. Once the target exists, jump to it (instantly, not as a smooth scroll from the top).
 */
function scrollToHash(triesLeft = 40): void {
  let id = window.location.hash.slice(1)
  try {
    id = decodeURIComponent(id)
  } catch {
    /* a malformed escape: try the raw text */
  }
  if (!id) return
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'instant' })
  else if (triesLeft > 0) requestAnimationFrame(() => scrollToHash(triesLeft - 1))
}

const host = document.getElementById('root')
if (host) {
  const root = createRoot(host)
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  if (window.location.hash.length > 1) requestAnimationFrame(() => scrollToHash())
  if (import.meta.env.DEV) window.__orbital = { unmount: () => root.unmount() }
}

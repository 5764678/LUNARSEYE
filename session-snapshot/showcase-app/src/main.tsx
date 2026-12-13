import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import { App } from './App'

const host = document.getElementById('root')
if (host) {
  const root = createRoot(host)
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  if (import.meta.env.DEV) window.__orbital = { unmount: () => root.unmount() }
}

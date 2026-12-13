import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Production-only strict Content-Security-Policy. The single inline script (the theme
 * bootstrap that runs before first paint) is allowed by hash, everything else is 'self'.
 */
function strictCsp(): Plugin {
  return {
    name: 'orbital-strict-csp',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const inline = /<script>([\s\S]*?)<\/script>/.exec(html)
        if (!inline || inline[1] === undefined) return html
        const hash = createHash('sha256').update(inline[1]).digest('base64')
        const policy = [
          "default-src 'self'",
          `script-src 'self' 'sha256-${hash}'`,
          "style-src 'self'",
          "img-src 'self' data: https:",
          "font-src 'self'",
          "connect-src 'self' https://api.nasa.gov https://api.wheretheiss.at http://api.open-notify.org",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'none'",
        ].join('; ')
        return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
      },
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), strictCsp()],
  build: { target: 'es2020', sourcemap: false },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
})

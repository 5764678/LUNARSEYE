import { createRequire } from 'node:module'
const APP = '/tmp/claude-0/s/394161030896/scratchpad/showcase/app'
const require = createRequire(APP + '/package.json')
const react = require('@vitejs/plugin-react')
export default {
  root: APP,
  cacheDir: '/tmp/claude-0/s/394161030896/scratchpad/showcase/qa/canvas/.vite-cache',
  plugins: [(react.default ?? react)()],
  server: { host: '127.0.0.1', port: 5931, strictPort: true },
}

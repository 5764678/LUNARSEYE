/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional personal api.nasa.gov key, baked in at build time; the shared DEMO_KEY is used when unset. */
  readonly VITE_NASA_API_KEY?: string
}

interface Window {
  /** Dev-only instrumentation: number of live canvas rAF chains (stripped from production builds). */
  __raf?: { active: number; started: number }
  /** Dev-only handle used by the test harness to unmount the React root. */
  __orbital?: { unmount: () => void }
}

/// <reference types="vite/client" />

interface Window {
  /** Dev-only instrumentation: number of live canvas rAF chains (stripped from production builds). */
  __raf?: { active: number; started: number }
  /** Dev-only handle used by the test harness to unmount the React root. */
  __orbital?: { unmount: () => void }
}

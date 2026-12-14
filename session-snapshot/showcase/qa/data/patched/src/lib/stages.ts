import { smoothstep } from './math'

/**
 * Scroll-progress windows of the three pinned stages: [fade-in start, fully in, start of fade-out, gone].
 * Shared by the DOM callouts and the canvas director so text and geometry are always in step.
 */
export const STAGE_WINDOWS = [
  [0.04, 0.12, 0.26, 0.34],
  [0.38, 0.46, 0.6, 0.68],
  [0.72, 0.8, 0.94, 0.98],
] as const

export function stageWeight(index: number, progress: number): number {
  const w = STAGE_WINDOWS[index]
  if (!w) return 0
  return smoothstep(w[0], w[1], progress) * (1 - smoothstep(w[2], w[3], progress))
}

import { smoothstep } from './math'

/**
 * Scroll-progress windows of the three pinned stages: [fade-in start, fully in, start of fade-out, gone].
 * Shared by the DOM callouts and the canvas director so text and geometry are always in step.
 * Each hold (fully in .. start of fade-out) is 24 % of the pinned travel and the fades are short (3-4 %), so a normal
 * wheel flick or a keyboard page step shows every stage at full strength for a readable beat.
 */
export const STAGE_WINDOWS = [
  [0.02, 0.06, 0.3, 0.33],
  [0.35, 0.39, 0.63, 0.66],
  [0.68, 0.72, 0.95, 0.98],
] as const

/** Scroll progress at the middle of a stage's hold: where the stage ticks and the "Orbit" anchor jump to. */
export function stageFocus(index: number): number {
  const w = STAGE_WINDOWS[index]
  return w ? (w[1] + w[2]) / 2 : 0
}

export function stageWeight(index: number, progress: number): number {
  const w = STAGE_WINDOWS[index]
  if (!w) return 0
  return smoothstep(w[0], w[1], progress) * (1 - smoothstep(w[2], w[3], progress))
}

import { describe, expect, it, vi } from "vitest";

import { readReducedMotion, REDUCED_MOTION_QUERY, watchReducedMotion } from "./use-reduced-motion";

function fakeHost(matches: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  };
  const matchMedia = vi.fn(() => query);
  return { host: { matchMedia } as never, listeners, matchMedia };
}

describe("reduced motion", () => {
  it("reads the system setting with the same query the stylesheet uses", () => {
    const on = fakeHost(true);
    expect(readReducedMotion(on.host)).toBe(true);
    expect(on.matchMedia).toHaveBeenCalledWith(REDUCED_MOTION_QUERY);
    expect(readReducedMotion(fakeHost(false).host)).toBe(false);
  });

  it("says no preference where there is no window or no matchMedia", () => {
    expect(readReducedMotion(undefined)).toBe(false);
    expect(readReducedMotion({} as never)).toBe(false);
  });

  it("subscribes and unsubscribes", () => {
    const { host, listeners } = fakeHost(false);
    const onChange = vi.fn();
    const stop = watchReducedMotion(onChange, host);
    expect(listeners.size).toBe(1);
    stop();
    expect(listeners.size).toBe(0);
    expect(watchReducedMotion(onChange, undefined)()).toBeUndefined();
  });
});

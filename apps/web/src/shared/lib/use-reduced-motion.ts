"use client";

import { useSyncExternalStore } from "react";

/** Same query the stylesheet uses (tokens.css and globals.css, "motion"). */
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

type MediaHost = { matchMedia?: (query: string) => Pick<MediaQueryList, "matches" | "addEventListener" | "removeEventListener"> };

/** True when the user asked the system for less motion. False where there is no window. */
export function readReducedMotion(host: MediaHost | undefined = typeof window === "undefined" ? undefined : window): boolean {
  return host?.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

/** Calls `onChange` when the setting changes; returns the unsubscribe function. */
export function watchReducedMotion(
  onChange: () => void,
  host: MediaHost | undefined = typeof window === "undefined" ? undefined : window,
): () => void {
  const query = host?.matchMedia?.(REDUCED_MOTION_QUERY);
  if (!query) return () => {};
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Whether to skip motion that travels: camera flights, number tweens, springs, parallax.
 * CSS handles its own transitions through the @media rule; this is for code that animates in
 * JavaScript or WebGL. The server and the first client render say "no preference", so
 * markup matches; a reduced-motion reader then switches on the next commit.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => watchReducedMotion(onChange),
    () => readReducedMotion(),
    () => false,
  );
}

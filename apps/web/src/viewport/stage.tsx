"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";

import styles from "./viewport.module.css";
import { hintText, isMacPlatform, type HintKind } from "./wheel";

export interface StageApi {
  /** Shows a short note over the view for about a second and a half. */
  hint: (kind: HintKind) => void;
  /** Shows the name flag next to a point (px from the stage's top-left corner), or hides it. */
  tip: (names: readonly string[] | null, x?: number, y?: number) => void;
}

type CanvasConfig = Pick<ComponentProps<typeof Canvas>, "camera" | "dpr" | "shadows" | "gl">;

const HINT_MS = 1600;

/** Asks for a frame when the view wakes up or is resized: a sleeping canvas draws nothing. */
function Wake({ awake }: { awake: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  useEffect(() => {
    if (awake) invalidate();
  }, [awake, invalidate, size]);
  return null;
}

/**
 * The shell both 3D views share.
 *
 * - Draws only on demand (`frameloop="demand"`) and not at all while it is scrolled out of
 *   view or the tab is hidden, so an idle page schedules no frames.
 * - Fades in when `ready`, never before: until then it shows a quiet empty stage with
 *   `loadingLabel`.
 * - The page keeps its scroll: wheel handling lives in `ViewControls`, and one finger scrolls
 *   the page while two rotate and zoom.
 * - `role="img"` with a one-line `label`, because a canvas has no text of its own.
 */
export function Stage({
  name,
  label,
  ready,
  loadingLabel,
  fadeMs = 800,
  canvas,
  children,
}: {
  name: string;
  label: string;
  ready: boolean;
  loadingLabel: string;
  fadeMs?: number;
  canvas: CanvasConfig;
  children: (api: StageApi) => ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const hintEl = useRef<HTMLDivElement>(null);
  const tipEl = useRef<HTMLDivElement>(null);
  const hintTimer = useRef<number>(0);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(() => typeof document === "undefined" || !document.hidden);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? true), { threshold: 0 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const onChange = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  const hint = useCallback((kind: HintKind) => {
    const el = hintEl.current;
    if (!el) return;
    el.textContent = hintText(kind, isMacPlatform(typeof navigator === "undefined" ? undefined : navigator));
    el.dataset.show = "true";
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => {
      el.dataset.show = "false";
    }, HINT_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(hintTimer.current), []);

  const tip = useCallback((names: readonly string[] | null, x = 0, y = 0) => {
    const el = tipEl.current;
    const host = root.current;
    if (!el || !host) return;
    if (!names || names.length === 0) {
      el.dataset.show = "false";
      delete host.dataset.hover;
      return;
    }
    const text = names.join("\n");
    if (el.textContent !== text) el.textContent = text;
    // Flip to the left of the pointer near the right edge so the flag never leaves the view.
    const flip = x > host.clientWidth - 230;
    el.style.transform = flip ? `translate(calc(${x - 14}px - 100%), ${y + 14}px)` : `translate(${x + 14}px, ${y + 14}px)`;
    el.dataset.show = "true";
    host.dataset.hover = "true";
  }, []);

  // Two fingers belong to the view (rotate and zoom): claim them so the page does not scroll
  // or zoom underneath. One finger is left alone, so a swipe on the globe scrolls the page.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let told = false;
    const onTouch = (event: TouchEvent) => {
      if (event.touches.length > 1 && event.cancelable) event.preventDefault();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "touch" && !told) {
        told = true;
        hint("touch");
      }
    };
    el.addEventListener("touchstart", onTouch, { passive: false });
    el.addEventListener("touchmove", onTouch, { passive: false });
    el.addEventListener("pointerdown", onPointerDown);
    return () => {
      el.removeEventListener("touchstart", onTouch);
      el.removeEventListener("touchmove", onTouch);
      el.removeEventListener("pointerdown", onPointerDown);
    };
  }, [hint]);

  const awake = inView && tabVisible;
  return (
    <div ref={root} className={styles.stage} data-stage={name} data-awake={awake}>
      <div
        className={styles.layer}
        data-ready={ready}
        style={{ "--fade": `${fadeMs}ms` } as CSSProperties}
        role="img"
        aria-label={label}
      >
        <Canvas {...canvas} frameloop={awake ? "demand" : "never"}>
          <Wake awake={awake} />
          {children({ hint, tip })}
        </Canvas>
      </div>
      {ready ? null : (
        <p className={styles.loading} role="status">
          {loadingLabel}
        </p>
      )}
      <div ref={hintEl} className={styles.hint} aria-hidden="true" />
      <div ref={tipEl} className={styles.tip} aria-hidden="true" />
    </div>
  );
}

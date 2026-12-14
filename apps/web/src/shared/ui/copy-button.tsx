"use client";

import { useEffect, useRef, useState } from "react";

import { Icon } from "./icons";

/**
 * Copies a value (a hash, a command) to the clipboard. The icon turns into a tick for two
 * seconds, and a hidden status line says "Copied" or "Copy failed" for a screen reader. Nothing
 * is shown that was not copied: on a page without clipboard access the button says so.
 */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("done");
    } catch {
      setState("failed");
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <>
      <button type="button" className="btn small icon-only copy-btn" onClick={copy} aria-label={`Copy ${label}`} title={`Copy ${label}`}>
        {state === "done" ? (
          <Icon name="check" size={14} />
        ) : (
          <svg className="icon" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
            <path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5" />
          </svg>
        )}
      </button>
      <span className="sr-only" role="status">
        {state === "done" ? "Copied" : state === "failed" ? "Copy failed. Select the text and copy it by hand." : ""}
      </span>
    </>
  );
}

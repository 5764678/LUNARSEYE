"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";

import { describeError } from "@/shared/api/client";
import { BRAND } from "@/shared/brand";

import "./answers.css";

/** The slice of a react-query result this component reads. Any `useQuery` result fits. */
interface QueryLike {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  fetchStatus: "fetching" | "paused" | "idle";
  refetch: (options?: { cancelRefetch?: boolean }) => Promise<unknown>;
}

/** Slower than this, a request is probably not just slow (a cold start takes up to a minute
 *  on the free host), so the page says so and offers a retry instead of waiting for ever. */
export const SLOW_AFTER_MS = 20_000;

/**
 * What to show in place of a result that has not arrived.
 *
 *  - working: a short status line, with `wait` for what the visitor can expect;
 *  - slow (after 20 s, or when the browser is offline): a plain message and a Retry button;
 *  - failed: the reason in plain words and a Try again button.
 *
 * Retry cancels the request in flight and starts a new one. Render it only while there is no
 * data; once data arrives the caller shows the data.
 */
export function LoadState({
  query,
  queryKey,
  what,
  wait,
  slowAfterMs = SLOW_AFTER_MS,
}: {
  query: QueryLike;
  /** The key of the query, so Retry can stop a request that is stuck. Without it, Retry only
   *  helps after a failure: react-query does not restart a first request that is in flight. */
  queryKey?: readonly unknown[];
  /** What is being worked out, as a noun phrase: "the timeline", "the site shares". */
  what: string;
  /** One sentence on what to expect, for example how long a first read takes. */
  wait?: ReactNode;
  slowAfterMs?: number;
}) {
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const client = useQueryClient();
  const waiting = query.isPending && !query.isError;
  const paused = waiting && query.fetchStatus === "paused";

  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlow(true), slowAfterMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting, attempt, slowAfterMs]);

  const retry = async () => {
    setSlow(false);
    setAttempt((n) => n + 1);
    if (queryKey) await client.cancelQueries({ queryKey, exact: true });
    void query.refetch({ cancelRefetch: true });
  };

  if (query.isError) {
    return (
      <div className="load-state failed" role="alert">
        <p>
          <b>Could not get {what}.</b> The {BRAND} service did not answer as expected. Nothing you chose has been lost.
        </p>
        <p className="dim small">{describeError(query.error)}</p>
        <button type="button" className="btn small" onClick={() => void retry()}>
          Try again
        </button>
      </div>
    );
  }
  if (!waiting) return null;
  if (slow || paused) {
    return (
      <div className="load-state slow" role="status">
        <p>
          <b>{paused ? "You look offline." : "This is taking longer than usual."}</b>{" "}
          {paused
            ? `${what[0]!.toUpperCase()}${what.slice(1)} will load when the connection is back.`
            : "The service may be waking up, which can take up to a minute."}
        </p>
        <button type="button" className="btn small" onClick={() => void retry()}>
          Retry
        </button>
      </div>
    );
  }
  return (
    <div className="load-state working" role="status" aria-busy="true">
      <p>
        Working out {what}…{wait ? <span className="dim"> {wait}</span> : null}
      </p>
    </div>
  );
}

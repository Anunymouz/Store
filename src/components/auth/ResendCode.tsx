"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const WAIT_SECONDS = 60;

/**
 * "Resend code" with a 60-second wait, shown as "in 0:42". The wait needs JS; without it the button is
 * simply available (the code services rate-limit sends anyway).
 */
export function ResendCode({ action, children }: { action: (fd: FormData) => Promise<void>; children: React.ReactNode }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [left, setLeft] = useState(WAIT_SECONDS);

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  const waiting = hydrated && left > 0;
  return (
    <form action={action} className="flex flex-wrap items-center justify-center gap-x-1 text-center text-[14px] text-muted">
      {children}
      Didn&apos;t get it?
      <button
        type="submit"
        disabled={waiting}
        className="inline-flex min-h-11 cursor-pointer items-center font-bold text-teal hover:text-teal-deep hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline"
      >
        Resend code
      </button>
      {waiting ? (
        <span className="tabular" aria-live="off">
          in {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
      ) : null}
    </form>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowsMark } from "@/components/ArrowsMark";

const SEEN_KEY = "nd_seen_splash";
const SESSION_KEY = "nd_splash_session";
const FULL_MS = 4000;
const FADE_MS = 500;
const REDUCED_MS = 1500;
const SKIP_FADE_MS = 200;

type Phase = "hidden" | "playing" | "leaving";

/** Whether to play the full splash now; records the visit so later loads skip it. Never throws. */
function shouldPlay(): boolean {
  try {
    if (window.matchMedia("(display-mode: standalone)").matches) {
      // Installed app: once per launch, not on every in-app page load.
      if (sessionStorage.getItem(SESSION_KEY)) return false;
      sessionStorage.setItem(SESSION_KEY, "1");
      return true;
    }
  } catch {
    // fall through to the first-visit check
  }
  try {
    if (localStorage.getItem(SEEN_KEY)) return false;
    localStorage.setItem(SEEN_KEY, "1");
    return true;
  } catch {
    // Storage blocked: we can't remember a visit, so don't replay the splash on every page.
    return false;
  }
}

/** Full-window teal overlay shown on the first visit (or an installed-app launch). The page renders underneath. */
export function Splash() {
  const [phase, setPhase] = useState<Phase>("hidden");
  const timers = useRef<number[]>([]);
  const skipRef = useRef<HTMLButtonElement>(null);
  // Decided once per mount: React Strict Mode runs effects twice in dev, and shouldPlay() records the visit.
  const play = useRef<boolean | null>(null);

  const finish = useCallback((fadeMs: number) => {
    timers.current.forEach(window.clearTimeout);
    setPhase("leaving");
    timers.current = [window.setTimeout(() => setPhase("hidden"), fadeMs)];
  }, []);

  // Visibility is decided after mount so server and first client render agree (both render nothing).
  useEffect(() => {
    play.current ??= shouldPlay();
    if (!play.current) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPhase("playing");
    const total = reduced ? REDUCED_MS : FULL_MS - FADE_MS;
    timers.current = [window.setTimeout(() => finish(FADE_MS), total)];
    return () => timers.current.forEach(window.clearTimeout);
  }, [finish]);

  useEffect(() => {
    if (phase === "hidden") return;
    skipRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter") finish(SKIP_FADE_MS);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase === "hidden", finish]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === "hidden") return null;

  return (
    <div
      role="dialog"
      aria-label="Welcome to Needam"
      data-testid="splash"
      className={`on-dark fixed inset-0 z-50 flex flex-col items-center justify-center bg-teal px-4 text-white transition-opacity ease-out ${
        phase === "leaving" ? "opacity-0" : "opacity-100"
      }`}
      style={{ transitionDuration: `${phase === "leaving" ? FADE_MS : 0}ms` }}
    >
      <button
        ref={skipRef}
        type="button"
        onClick={() => finish(SKIP_FADE_MS)}
        className="absolute top-4 right-4 flex min-h-11 cursor-pointer items-center rounded-lg border border-white/60 px-5 font-bold text-white hover:bg-white/10"
      >
        Skip
      </button>
      <div className="flex flex-col items-center gap-3 lg:gap-5">
        <div className="relative">
          <span className="splash-ring absolute inset-0 rounded-full border-4 border-amber" aria-hidden="true" />
          <ArrowsMark tone="white" className="relative h-28 w-28 lg:h-[168px] lg:w-[168px]" />
        </div>
        <p className="splash-word text-5xl font-bold tracking-tight lg:text-7xl">needam</p>
        <p className="splash-tagline text-center text-base lg:text-xl lg:whitespace-nowrap">
          Say what you need. Sellers come to you.
        </p>
      </div>
    </div>
  );
}

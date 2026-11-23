"use client";

import { useEffect } from "react";

// Replaces the root layout, so it carries its own html/body and inline Signboard styles: no Tailwind, no
// layout fonts or providers (any of those may be what failed). System font on purpose.
const TEAL = "#0B7A6F";
const INK = "#0F2E2A";
const MUTED = "#4B6360";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const button = {
    minHeight: 44,
    padding: "0 20px",
    borderRadius: 9999,
    fontWeight: 700,
    fontSize: 15,
    fontFamily: "inherit",
    display: "inline-flex",
    alignItems: "center",
    cursor: "pointer",
    boxSizing: "border-box",
  } as const;

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#fff", color: INK, fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "48px 16px", display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 16 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10, color: TEAL, fontSize: 28, fontWeight: 800, letterSpacing: "-0.03em" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/needam-mark.svg" alt="" width={34} height={34} />
            needam
          </span>
          <h1 style={{ fontSize: 30, lineHeight: 1.15, letterSpacing: "-0.02em", margin: "16px 0 0", fontWeight: 800 }}>Something went wrong</h1>
          <p style={{ color: MUTED, fontSize: 18, lineHeight: 1.5, margin: 0 }}>
            We hit a problem on our side. Try again, or go back to the home page.
          </p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" onClick={() => retry()} style={{ ...button, background: TEAL, color: "#fff", border: 0 }}>
              Try again
            </button>
            {/* A plain anchor on purpose: the router may be what broke, so force a full page load. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, background: "#fff", color: TEAL, border: `1px solid ${TEAL}`, textDecoration: "none" }}>
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}

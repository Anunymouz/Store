"use client";

import { useEffect } from "react";

// Replaces the root layout, so it carries its own html/body and inline brand styles (no Tailwind here).
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const button = {
    minHeight: 44,
    padding: "0 20px",
    borderRadius: 8,
    fontWeight: 700,
    fontSize: 16,
    display: "inline-flex",
    alignItems: "center",
    cursor: "pointer",
  } as const;

  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#ECF6F4", color: "#0F2E2A", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ maxWidth: 448, margin: "0 auto", padding: "48px 16px" }}>
          <h1 style={{ color: "#0B7A6F", fontSize: 30, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#2E5D57", margin: "0 0 16px" }}>We hit a problem on our side. Please try again.</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button type="button" onClick={() => retry()} style={{ ...button, background: "#0B7A6F", color: "#fff", border: 0 }}>
              Try again
            </button>
            {/* A plain anchor on purpose: the router may be what broke, so force a full page load. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, background: "#fff", color: "#0B7A6F", border: "1px solid #0B7A6F", textDecoration: "none" }}>
              Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside the card (a native modal still lets focus leave to the browser's own UI). */
function trapTab(e: React.KeyboardEvent<HTMLDialogElement>) {
  if (e.key !== "Tab") return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (items.length === 0) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === e.currentTarget)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}

/**
 * The glass auth card. Server-rendered as an open <dialog> over a dimmed, blurred page so it works without
 * JS (its forms post to server actions). With JS it becomes a real modal: focus is trapped, the page behind
 * is inert and Esc closes it. Closing goes to `closeHref` (the URL without the card's params).
 */
export function AuthDialog({
  closeHref,
  lead,
  stepKey,
  children,
}: {
  closeHref: string;
  /** Top-left of the card: the tabs, or a back link. */
  lead?: React.ReactNode;
  /** Changes with each step, so focus moves to the new step's first field. */
  stepKey: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (!d.matches(":modal")) {
      d.close();
      d.showModal();
    }
    // The step's main field, else the card itself (not the first tab, which would show a focus ring).
    (d.querySelector<HTMLElement>("[data-autofocus]") ?? d).focus();
  }, [stepKey]);

  return (
    <>
      <div className="auth-scrim" aria-hidden="true" />
      <dialog
        ref={ref}
        open
        tabIndex={-1}
        aria-labelledby="auth-title"
        className="auth-card"
        onKeyDown={trapTab}
        onCancel={(e) => {
          e.preventDefault();
          router.replace(closeHref, { scroll: false });
        }}
      >
        <div className="mb-4 flex min-h-11 items-center justify-between gap-3">
          <div className="min-w-0">{lead}</div>
          <Link
            href={closeHref}
            replace
            scroll={false}
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-ink/[.07] text-ink transition-colors hover:bg-ink/[.12] active:bg-ink/[.16]"
          >
            <X size={18} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        </div>
        {children}
      </dialog>
    </>
  );
}

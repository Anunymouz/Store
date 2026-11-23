"use client";

import { useRef } from "react";
import { X } from "lucide-react";

/**
 * Bottom sheet on phone, centred dialog on laptop. A native modal <dialog>: focus trap, Esc to close.
 * `trigger` is the label of the opener button; `triggerClassName` replaces its default look.
 */
export function Sheet({
  trigger,
  title,
  children,
  triggerClassName,
}: {
  trigger: React.ReactNode;
  title: string;
  children: React.ReactNode;
  triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <div>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={
          triggerClassName ??
          "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-pill border border-field bg-white px-4 font-semibold text-ink"
        }
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-[20px] bg-white p-5 text-ink backdrop:bg-ink/50 md:inset-0 md:m-auto md:max-h-[80dvh] md:w-[520px] md:rounded-[20px]"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
            className="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-pill text-ink hover:bg-surface"
          >
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        {children}
      </dialog>
    </div>
  );
}

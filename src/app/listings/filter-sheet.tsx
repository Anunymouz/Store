"use client";

import { useRef } from "react";

/** Mobile bottom sheet around the filter form (a native modal dialog: focus trap, Esc to close). */
export function FilterSheet({ activeCount, children }: { activeCount: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="flex min-h-11 cursor-pointer items-center rounded-lg border border-teal bg-white px-4 font-bold text-teal"
      >
        Filters{activeCount > 0 ? ` (${activeCount})` : ""}
      </button>
      <dialog
        ref={ref}
        aria-labelledby="filter-sheet-title"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close(); // tap on the backdrop
        }}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-mint p-4 text-ink backdrop:bg-ink/50"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="filter-sheet-title" className="text-lg font-bold text-teal">
            Filters
          </h2>
          <button type="button" onClick={() => ref.current?.close()} className="min-h-11 cursor-pointer px-3 font-bold text-teal">
            Close
          </button>
        </div>
        {children}
      </dialog>
    </div>
  );
}

import Link from "next/link";

export type TabItem = { id: string; label: string; href: string; icon?: React.ReactNode };

/** Link-based tab row (Signboard category tabs): active tab gets an ink underline. */
export function Tabs({ items, active, label }: { items: TabItem[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto">
      {items.map((t) => {
        const on = t.id === active;
        return (
          <Link
            key={t.id}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-[44px] flex-col items-center gap-1.5 border-b-2 px-3 pb-3 pt-2.5 text-[13px] font-semibold whitespace-nowrap no-underline ${
              on ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {t.icon}
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

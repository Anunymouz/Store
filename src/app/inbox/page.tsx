import Link from "next/link";
import { Suspense } from "react";
import { Bell, MessageCircle } from "lucide-react";
import { gutter } from "@/components/AppShell";
import { Avatar } from "@/components/ui/Avatar";
import { buttonClass } from "@/components/ui/Button";
import { requireUser } from "@/lib/auth/guards";
import { listConversations } from "@/lib/chat/service";
import { shortWhen } from "@/lib/when";

export default function InboxPage() {
  return (
    <main className={`${gutter} pb-12 pt-5 lg:pt-8`}>
      <div className="flex max-w-3xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Inbox</h1>
          <Link href="/notifications" className={buttonClass("outline", "md", "no-underline")}>
            <Bell size={18} aria-hidden="true" />
            Notifications
          </Link>
        </div>
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Conversations />
        </Suspense>
      </div>
    </main>
  );
}

async function Conversations() {
  const user = await requireUser("/inbox");
  const items = await listConversations(user.id);
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-card bg-surface p-5">
        <MessageCircle size={28} strokeWidth={1.8} aria-hidden="true" className="text-teal" />
        <p className="text-muted">No conversations yet. When you chat with a buyer or seller about a request or a listing, it shows up here.</p>
      </div>
    );
  }
  const now = new Date();
  return (
    <ul className="flex flex-col divide-y divide-line border-y border-line">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            href={`/inbox/${c.id}`}
            className={`-mx-3 flex min-w-0 items-start gap-3 rounded-card px-3 py-3.5 text-ink no-underline transition-colors hover:bg-surface ${c.unread ? "bg-amber-tint/60" : ""}`}
          >
            <Avatar name={c.other.name} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-baseline justify-between gap-3">
                <span className={`truncate text-base ${c.unread ? "font-bold" : "font-semibold"}`}>{c.other.name}</span>
                {c.lastMessage ? (
                  <time dateTime={c.lastMessage.createdAt.toISOString()} className="tabular shrink-0 text-xs text-muted">
                    {shortWhen(c.lastMessage.createdAt, now)}
                  </time>
                ) : null}
              </span>
              <span className="truncate text-sm text-muted">About: {c.subject.title}</span>
              <span className="flex items-center justify-between gap-3">
                <span className={`truncate text-sm ${c.unread ? "font-semibold text-ink" : "text-muted"}`}>
                  {c.lastMessage ? c.lastMessage.body : "No messages yet"}
                </span>
                {c.unread ? (
                  <span className="shrink-0 rounded-pill bg-amber px-2 py-px text-xs font-bold text-ink">New</span>
                ) : null}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

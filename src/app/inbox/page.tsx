import Link from "next/link";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/guards";
import { listConversations } from "@/lib/chat/service";

export default function InboxPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-3xl font-bold text-teal">Inbox</h1>
        <Link href="/notifications" className="flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold text-teal">
          Notifications
        </Link>
      </div>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Conversations />
      </Suspense>
    </main>
  );
}

async function Conversations() {
  const user = await requireUser("/inbox");
  const items = await listConversations(user.id);
  if (items.length === 0) {
    return <p className="rounded-xl bg-white p-4 text-muted">No conversations yet. When a buyer and seller start chatting, it shows up here.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <li key={c.id}>
          <Link href={`/inbox/${c.id}`} className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-white p-3 shadow-sm">
            <span className="flex items-center justify-between gap-2">
              <span className={`truncate ${c.unread ? "font-bold" : ""}`}>{c.other.name}</span>
              {c.unread ? (
                <span className="shrink-0 rounded-full bg-amber px-2 text-xs font-bold text-ink">New</span>
              ) : null}
            </span>
            <span className="truncate text-sm text-muted">About: {c.subject.title}</span>
            <span className={`truncate text-sm ${c.unread ? "font-bold" : "text-muted"}`}>
              {c.lastMessage ? c.lastMessage.body : "No messages yet"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

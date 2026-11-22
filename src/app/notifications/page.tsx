import Link from "next/link";
import { Suspense } from "react";
import { Button } from "@/components/Button";
import { requireUser } from "@/lib/auth/guards";
import { formatPesewas } from "@/lib/money";
import { listNotifications } from "@/lib/notifications/service";
import { markAllReadAction } from "./actions";

export default function NotificationsPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-bold text-teal">Notifications</h1>
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Notifications />
      </Suspense>
    </main>
  );
}

type Payload = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Turns a stored notification into display text and a link; unknown types are skipped by the caller. */
function describe(type: string, p: Payload): { text: string; href: string } | null {
  switch (type) {
    case "NEW_REQUEST":
      return { text: `New request in ${text(p.regionName)}: ${text(p.title)}`, href: `/requests/${text(p.requestId)}` };
    case "NEW_OFFER":
      return {
        text: `New offer on "${text(p.requestTitle)}"${typeof p.pricePesewas === "number" ? ` at ${formatPesewas(p.pricePesewas)}` : ""}`,
        href: `/requests/${text(p.requestId)}`,
      };
    case "NEW_MESSAGE":
      return { text: `New message: ${text(p.preview)}`, href: `/inbox/${text(p.conversationId)}` };
    default:
      return null;
  }
}

async function Notifications() {
  const user = await requireUser("/notifications");
  const items = (await listNotifications(user.id)).flatMap((n) => {
    const d = describe(n.type, (n.payload ?? {}) as Payload);
    return d ? [{ n, d }] : [];
  });
  if (items.length === 0) return <p className="rounded-xl bg-white p-4 text-muted">Nothing here yet.</p>;
  const hasUnread = items.some(({ n }) => !n.readAt);
  return (
    <>
      {hasUnread ? (
        <form action={markAllReadAction}>
          <Button type="submit" variant="ghost">
            Mark all as read
          </Button>
        </form>
      ) : null}
      <ul className="flex flex-col gap-2">
        {items.map(({ n, d }) => (
          <li key={n.id}>
            <Link href={d.href} className={`block min-w-0 rounded-xl bg-white p-3 shadow-sm ${n.readAt ? "" : "font-bold ring-2 ring-amber"}`}>
              <span className="block break-words">{d.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

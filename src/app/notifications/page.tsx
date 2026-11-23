import Link from "next/link";
import { Suspense } from "react";
import { Bell, ClipboardList, MessageCircle, Tag } from "lucide-react";
import { gutter } from "@/components/AppShell";
import { Button } from "@/components/ui/Button";
import { requireUser } from "@/lib/auth/guards";
import { formatPesewas } from "@/lib/money";
import { listNotifications } from "@/lib/notifications/service";
import { shortWhen } from "@/lib/when";
import { markAllReadAction } from "./actions";

const ICON = { NEW_REQUEST: ClipboardList, NEW_OFFER: Tag, NEW_MESSAGE: MessageCircle } as const;

export default function NotificationsPage() {
  return (
    <main className={`${gutter} pb-12 pt-5 lg:pt-8`}>
      <div className="flex max-w-3xl flex-col gap-5">
        <Suspense
          fallback={
            <>
              <Heading />
              <p className="text-muted">Loading…</p>
            </>
          }
        >
          <Notifications />
        </Suspense>
      </div>
    </main>
  );
}

function Heading({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">Notifications</h1>
      {children}
    </div>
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
  if (items.length === 0) {
    return (
      <>
        <Heading />
        <div className="flex flex-col items-start gap-3 rounded-card bg-surface p-5">
          <Bell size={28} strokeWidth={1.8} aria-hidden="true" className="text-teal" />
          <p className="text-muted">Nothing here yet. New requests, offers and messages for you show up here.</p>
        </div>
      </>
    );
  }
  const unread = items.filter(({ n }) => !n.readAt).length;
  const now = new Date();
  return (
    <>
      <Heading>
        {unread > 0 ? (
          <form action={markAllReadAction}>
            <Button type="submit" variant="outline">
              Mark all as read
            </Button>
          </form>
        ) : null}
      </Heading>
      <ul className="flex flex-col divide-y divide-line border-y border-line">
        {items.map(({ n, d }) => {
          const Icon = ICON[n.type as keyof typeof ICON] ?? Bell;
          const isNew = !n.readAt;
          return (
            <li key={n.id}>
              <Link
                href={d.href}
                className={`-mx-3 flex min-w-0 items-start gap-3 rounded-card px-3 py-3.5 text-ink no-underline transition-colors hover:bg-surface ${isNew ? "bg-amber-tint/60" : ""}`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-10 shrink-0 items-center justify-center rounded-full ${isNew ? "bg-amber text-ink" : "bg-surface text-muted"}`}
                >
                  <Icon size={19} strokeWidth={2} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className={`break-words ${isNew ? "font-bold" : "text-muted"}`}>
                    {isNew ? <span className="sr-only">Unread: </span> : null}
                    {d.text}
                  </span>
                  <time dateTime={n.createdAt.toISOString()} className="tabular text-xs text-muted">
                    {shortWhen(n.createdAt, now)}
                  </time>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

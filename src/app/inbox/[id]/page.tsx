import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ChevronLeft, Phone, SendHorizontal } from "lucide-react";
import { gutter } from "@/components/AppShell";
import { StickyAction } from "@/components/StickyAction";
import { Avatar } from "@/components/ui/Avatar";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { requireUser } from "@/lib/auth/guards";
import { getConversationView, markConversationRead } from "@/lib/chat/service";
import { prisma } from "@/lib/db";
import { lookup } from "@/lib/lookup";
import { shortWhen } from "@/lib/when";
import { sendMessageAction, shareContactAction } from "../actions";
import { Poller } from "./poller";

const ERRORS: Record<string, string> = {
  bad_body: "Write a message between 1 and 2000 characters.",
  invalid_phone: "Enter a Ghana mobile number, like 024 123 4567.",
  phone_taken: "That phone number is already used by another account.",
};
const PHONE_ERRORS = new Set(["invalid_phone", "phone_taken"]);

export default function ConversationPage({ params, searchParams }: PageProps<"/inbox/[id]">) {
  return (
    <main className={`${gutter} pb-6 pt-4 lg:pb-12 lg:pt-6`}>
      <div className="flex max-w-3xl flex-col gap-5">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>
          <Conversation params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Conversation({
  params,
  searchParams,
}: {
  params: PageProps<"/inbox/[id]">["params"];
  searchParams: PageProps<"/inbox/[id]">["searchParams"];
}) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/inbox/${id}`);

  let view;
  try {
    view = await getConversationView(id, user.id);
  } catch (e) {
    if (e instanceof Error && (e.message === "forbidden" || e.message === "not_found")) notFound();
    throw e;
  }
  await markConversationRead(id, user.id);

  const convo = await prisma.conversation.findUniqueOrThrow({
    where: { id },
    select: { buyerId: true, buyerContactSharedAt: true, sellerContactSharedAt: true },
  });
  const iShared = Boolean(convo.buyerId === user.id ? convo.buyerContactSharedAt : convo.sellerContactSharedAt);
  const error = lookup(ERRORS, sp.error);
  const phoneError = error && typeof sp.error === "string" && PHONE_ERRORS.has(sp.error) ? error : undefined;
  const needsPhone = !user.phone;
  const confirming = (sp.confirm === "share" || sp.share === "need_phone" || needsPhone) && !iShared;
  const subjectHref = view.subject.type === "request" ? `/requests/${view.subject.id}` : `/listings/${view.subject.id}`;
  const now = new Date();

  return (
    <>
      <Poller />
      <header className="flex min-w-0 flex-col gap-3">
        <Link href="/inbox" className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-teal no-underline hover:underline">
          <ChevronLeft size={18} aria-hidden="true" />
          Back to inbox
        </Link>
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={view.other.name} size="lg" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="font-display truncate text-[26px] leading-tight tracking-[-0.03em] text-ink md:text-[30px]">{view.other.name}</h1>
            <p className="truncate text-sm text-muted">
              About:{" "}
              <Link href={subjectHref} className="font-semibold text-teal underline">
                {view.subject.title}
              </Link>
            </p>
          </div>
        </div>
        {view.other.phone ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
            <Phone size={18} aria-hidden="true" className="text-teal" />
            {view.other.name}&apos;s phone:{" "}
            <a href={`tel:${view.other.phone}`} className="tabular text-teal underline">
              {view.other.phone}
            </a>
          </p>
        ) : (
          <p className="text-sm text-muted">{view.other.name} hasn&apos;t shared a phone number with you.</p>
        )}
      </header>

      {iShared ? (
        <Notice tone="status">You&apos;ve shared your phone number in this chat.</Notice>
      ) : confirming ? (
        <form action={shareContactAction} className="flex flex-col gap-3 rounded-card border border-amber bg-amber-tint p-4">
          <input type="hidden" name="conversationId" value={id} />
          <p className="font-semibold text-ink">
            Share your phone number with {view.other.name}? They will be able to see it in this chat.
          </p>
          {needsPhone ? (
            <Input
              id="phone"
              name="phone"
              label="Your phone number"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="024 123 4567"
              required
              error={phoneError}
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="amber">
              Yes, share my number
            </Button>
            <Link href={`/inbox/${id}`} className={buttonClass("outline", "md", "no-underline")}>
              Cancel
            </Link>
          </div>
        </form>
      ) : (
        <Link href={`/inbox/${id}?confirm=share`} className={buttonClass("outline", "md", "w-fit no-underline")}>
          <Phone size={18} aria-hidden="true" />
          Share my phone number
        </Link>
      )}

      {error && !phoneError ? <Notice tone="alert">{error}</Notice> : null}

      <ul aria-label="Conversation" className="flex flex-col gap-2 border-t border-line pt-5">
        {view.messages.length === 0 ? <li className="self-center py-6 text-muted">No messages yet. Say hello.</li> : null}
        {view.messages.map((m) => (
          <li
            key={m.id}
            className={`flex max-w-[85%] min-w-0 flex-col gap-1 rounded-[18px] px-3.5 py-2.5 md:max-w-[70%] ${
              m.mine ? "self-end rounded-br-md bg-teal text-white" : "self-start rounded-bl-md bg-surface text-ink"
            }`}
          >
            {m.mine ? <span className="sr-only">You:</span> : null}
            <span className="break-words whitespace-pre-wrap">{m.body}</span>
            <time
              dateTime={m.createdAt.toISOString()}
              className={`tabular text-xs ${m.mine ? "self-end text-board-sub" : "text-muted"}`}
            >
              {shortWhen(m.createdAt, now)}
            </time>
          </li>
        ))}
      </ul>

      <StickyAction>
        <form action={sendMessageAction} className="flex items-end gap-2">
          <input type="hidden" name="conversationId" value={id} />
          <label htmlFor="body" className="sr-only">
            Message
          </label>
          <textarea
            id="body"
            name="body"
            rows={2}
            maxLength={2000}
            required
            placeholder={`Message ${view.other.name}`}
            className="min-h-[52px] min-w-0 flex-1 resize-none rounded-[22px] border border-field bg-white px-4 py-3 text-ink placeholder:text-muted"
          />
          <Button type="submit" size="lg" className="shrink-0 px-5">
            <SendHorizontal size={18} aria-hidden="true" />
            Send
          </Button>
        </form>
      </StickyAction>
    </>
  );
}

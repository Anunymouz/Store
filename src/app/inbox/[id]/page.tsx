import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/Button";
import { requireUser } from "@/lib/auth/guards";
import { getConversationView, markConversationRead } from "@/lib/chat/service";
import { prisma } from "@/lib/db";
import { lookup } from "@/lib/lookup";
import { sendMessageAction, shareContactAction } from "../actions";
import { Poller } from "./poller";

const ERRORS: Record<string, string> = {
  bad_body: "Write a message between 1 and 2000 characters.",
  invalid_phone: "Enter a Ghana mobile number, like 024 123 4567.",
  phone_taken: "That phone number is already used by another account.",
};

export default function ConversationPage({ params, searchParams }: PageProps<"/inbox/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6">
      <Suspense fallback={<p className="text-muted">Loading…</p>}>
        <Conversation params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const timeFmt = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Accra" });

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
  const needsPhone = !user.phone;
  const confirming = (sp.confirm === "share" || sp.share === "need_phone" || needsPhone) && !iShared;
  const subjectHref = view.subject.type === "request" ? `/requests/${view.subject.id}` : `/listings/${view.subject.id}`;

  return (
    <>
      <Poller />
      <header className="flex min-w-0 flex-col gap-1">
        <Link href="/inbox" className="text-sm text-teal underline">
          Back to inbox
        </Link>
        <h1 className="truncate text-2xl font-bold text-teal">{view.other.name}</h1>
        <p className="truncate text-sm text-muted">
          About:{" "}
          <Link href={subjectHref} className="underline">
            {view.subject.title}
          </Link>
        </p>
        {view.other.phone ? (
          <p className="font-bold">
            {view.other.name}&apos;s phone: <a href={`tel:${view.other.phone}`} className="text-teal underline">{view.other.phone}</a>
          </p>
        ) : (
          <p className="text-sm text-muted">{view.other.name} hasn&apos;t shared a phone number with you.</p>
        )}
      </header>

      {iShared ? (
        <p role="status" className="rounded-lg bg-white p-3 text-sm">
          You&apos;ve shared your phone number in this chat.
        </p>
      ) : confirming ? (
        <form action={shareContactAction} className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm ring-2 ring-amber">
          <input type="hidden" name="conversationId" value={id} />
          <p className="font-bold">Share your phone number with {view.other.name}? They will be able to see it in this chat.</p>
          {needsPhone ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="phone" className="text-sm">
                Your phone number
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="024 123 4567"
                required
                className="min-h-11 rounded-lg border border-teal/40 bg-white px-3"
              />
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="accent">
              Yes, share my number
            </Button>
            <Link href={`/inbox/${id}`} className="flex min-h-11 items-center rounded-lg border border-teal bg-white px-5 font-bold text-teal">
              Cancel
            </Link>
          </div>
        </form>
      ) : (
        <Link
          href={`/inbox/${id}?confirm=share`}
          className="flex min-h-11 items-center justify-center rounded-lg border border-teal bg-white px-5 font-bold text-teal"
        >
          Share my phone number
        </Link>
      )}

      {error ? (
        <p role="alert" className="rounded-lg bg-white p-3 font-bold text-ink ring-2 ring-amber">
          {error}
        </p>
      ) : null}

      <ul aria-label="Conversation" className="flex flex-col gap-2">
        {view.messages.length === 0 ? <li className="text-muted">No messages yet. Say hello.</li> : null}
        {view.messages.map((m) => (
          <li
            key={m.id}
            className={`flex max-w-[85%] min-w-0 flex-col gap-0.5 rounded-xl p-3 ${m.mine ? "self-end bg-teal text-white" : "self-start bg-white"}`}
          >
            <span className="break-words whitespace-pre-wrap">{m.body}</span>
            <time dateTime={m.createdAt.toISOString()} className={`text-xs ${m.mine ? "text-white/80" : "text-muted"}`}>
              {timeFmt.format(m.createdAt)}
            </time>
          </li>
        ))}
      </ul>

      <form action={sendMessageAction} className="flex flex-col gap-2">
        <input type="hidden" name="conversationId" value={id} />
        <label htmlFor="body" className="text-sm">
          Message
        </label>
        <textarea
          id="body"
          name="body"
          rows={3}
          maxLength={2000}
          required
          className="min-h-11 rounded-lg border border-teal/40 bg-white px-3 py-2"
        />
        <Button type="submit">Send</Button>
      </form>
    </>
  );
}

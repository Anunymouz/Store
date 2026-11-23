"use server";

import { notFound, redirect } from "next/navigation";
import { ZodError } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { sendMessage, shareMyPhone } from "@/lib/chat/service";

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** Runs a chat call; non-participants and missing conversations are a 404, a bad body returns to the page with ?error. */
async function run(conversationId: string, fn: (userId: string) => Promise<unknown>): Promise<never> {
  const user = await requireUser(`/inbox/${conversationId}`);
  let error: string | null = null;
  try {
    await fn(user.id);
  } catch (e) {
    if (e instanceof ZodError) error = "bad_body";
    else if (e instanceof Error && (e.message === "forbidden" || e.message === "not_found")) notFound();
    else throw e;
  }
  redirect(`/inbox/${encodeURIComponent(conversationId)}${error ? `?error=${error}` : ""}`);
}

export async function sendMessageAction(formData: FormData): Promise<void> {
  const id = str(formData.get("conversationId"));
  await run(id, (userId) => sendMessage(id, userId, str(formData.get("body"))));
}

export async function shareContactAction(formData: FormData): Promise<void> {
  const id = str(formData.get("conversationId"));
  const user = await requireUser(`/inbox/${id}`);
  let result;
  try {
    result = await shareMyPhone(id, user.id, str(formData.get("phone")));
  } catch (e) {
    if (e instanceof Error && e.message === "not_found") notFound();
    throw e;
  }
  const base = `/inbox/${encodeURIComponent(id)}`;
  if (result.ok) redirect(base);
  switch (result.code) {
    case "forbidden":
      notFound();
    case "need_phone":
      redirect(`${base}?share=need_phone`);
    case "invalid_phone":
      redirect(`${base}?share=need_phone&error=invalid_phone`);
    case "phone_taken":
      redirect(`${base}?share=need_phone&error=phone_taken`);
  }
}

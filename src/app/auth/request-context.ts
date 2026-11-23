import { headers } from "next/headers";
import { after } from "next/server";
import type { AccountCtx } from "@/lib/auth/account";
import { readDeviceCookie } from "@/lib/auth/devices";
import { getEmailSender, type EmailSender } from "@/lib/email";
import { clientIp } from "@/lib/net/client-ip";

/**
 * A mailer that queues every send to run after the response (Next's `after()`), so whether a mail goes out
 * (and how long it takes) never shows in the response timing. Failures are logged, never surfaced.
 */
export function deferredMailer(): EmailSender {
  return {
    async send(msg) {
      after(async () => {
        try {
          await getEmailSender().send(msg);
        } catch (e) {
          console.error("[auth] email send failed:", e instanceof Error ? e.name : "unknown");
        }
      });
    },
  };
}

/** The account-service context for this request: client IP (trusted hops only), this browser's device token, deferred mail. */
export async function authCtx(): Promise<AccountCtx> {
  return { ip: clientIp(await headers()), deviceToken: await readDeviceCookie(), mailer: deferredMailer() };
}

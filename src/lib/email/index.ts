import { ConsoleEmailSender } from "./console";
import type { EmailSender } from "./types";

export type { EmailSender } from "./types";
export { ConsoleEmailSender } from "./console";

let sender: EmailSender | undefined;

/**
 * Returns the process-wide email sender. Outside production this is a console sender.
 * In production a real provider (selected by EMAIL_PROVIDER, not yet implemented) is
 * required, so this throws until one is configured.
 */
export function getEmailSender(): EmailSender {
  if (process.env.NODE_ENV === "production") {
    throw new Error("email_sender_not_configured");
  }
  sender ??= new ConsoleEmailSender();
  return sender;
}

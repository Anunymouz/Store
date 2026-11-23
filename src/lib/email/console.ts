import type { EmailSender } from "./types";

const MAX_KEPT = 50;

/** Dev/test sender: records the last 50 messages in `sent`, logs only in development/test. */
export class ConsoleEmailSender implements EmailSender {
  sent: { to: string; subject: string; text: string }[] = [];

  async send(msg: { to: string; subject: string; text: string }): Promise<void> {
    this.sent.push(msg);
    if (this.sent.length > MAX_KEPT) this.sent.splice(0, this.sent.length - MAX_KEPT);
    const env = process.env.NODE_ENV;
    if (env === "development" || env === "test") {
      console.log(`[email] to=${msg.to} subject=${msg.subject} text=${msg.text}`);
    }
  }
}

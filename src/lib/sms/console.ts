import type { SmsSender } from "./types";

/** Dev/test sender: logs the message and records it in `sent`. */
export class ConsoleSmsSender implements SmsSender {
  sent: { to: string; body: string }[] = [];

  async send(to: string, body: string): Promise<void> {
    this.sent.push({ to, body });
    console.log(`[sms] to=${to} body=${body}`);
  }
}

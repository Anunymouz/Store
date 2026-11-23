import { afterEach, describe, expect, it, vi } from "vitest";
import { ConsoleEmailSender } from "@/lib/email/console";
import { getEmailSender } from "@/lib/email";

afterEach(() => vi.unstubAllEnvs());

describe("email sender", () => {
  it("keeps only the last 50 messages", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const s = new ConsoleEmailSender();
    for (let i = 0; i < 55; i++) await s.send({ to: "a@b.c", subject: `s${i}`, text: "t" });
    expect(s.sent).toHaveLength(50);
    expect(s.sent[0].subject).toBe("s5");
  });

  it("returns a singleton outside production and throws in production", () => {
    vi.stubEnv("NODE_ENV", "test");
    expect(getEmailSender()).toBe(getEmailSender());
    vi.stubEnv("NODE_ENV", "production");
    expect(() => getEmailSender()).toThrow("email_sender_not_configured");
  });
});

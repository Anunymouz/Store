import { afterEach, describe, expect, it, vi } from "vitest";
import { ConsoleEmailSender } from "@/lib/email/console";
import { getEmailSender } from "@/lib/email";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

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

  it.each(["production", "staging", ""])("does not log when NODE_ENV is %j", async (env) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", env);
    await new ConsoleEmailSender().send({ to: "a@b.c", subject: "s", text: "code 123456" });
    expect(log).not.toHaveBeenCalled();
  });

  it("logs in development and test", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    for (const env of ["development", "test"]) {
      vi.stubEnv("NODE_ENV", env);
      await new ConsoleEmailSender().send({ to: "a@b.c", subject: "s", text: "t" });
    }
    expect(log).toHaveBeenCalledTimes(2);
  });
});

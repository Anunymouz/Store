import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { getEmailSender } from "@/lib/email";
import { resetDb } from "../helpers/db";

// --- next/* stand-ins: an in-memory cookie jar, request headers, redirect-as-throw and a queue for after().
type Jar = Map<string, { value: string; opts?: Record<string, unknown> }>;
const jar: Jar = new Map();
const reqHeaders = new Headers();
const afterQueue: (() => unknown)[] = [];

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)!.value } : undefined),
    set: (name: string, value: string, opts?: Record<string, unknown>) => void jar.set(name, { value, opts }),
    delete: (name: string | { name: string }) => void jar.delete(typeof name === "string" ? name : name.name),
  }),
  headers: async () => reqHeaders,
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));
vi.mock("next/server", () => ({
  after: (fn: () => unknown) => void afterQueue.push(fn),
  connection: async () => {},
}));

const actions = await import("@/app/auth/actions");

const form = (o: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.set(k, v);
  return fd;
};
async function run(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    const m = /^REDIRECT:(.*)$/.exec((e as Error).message);
    if (m) return m[1];
    throw e;
  }
  throw new Error("expected a redirect");
}
const flush = async () => {
  while (afterQueue.length) await afterQueue.shift()!();
};
const mailbox = () => (getEmailSender() as unknown as { sent: { to: string; subject: string; text: string }[] }).sent;
const cookie = (n: string) => jar.get(n)?.value;
const PASSWORD = "correct horse battery";

async function signUp(email: string, role = "SELLER", here = "/") {
  expect(await run(actions.signUpAction(form({ email, password: PASSWORD, role, here })))).toBe(`${here}?auth=code`);
  await flush();
  return run(actions.verifySignUpAction(form({ code: "000000", name: "Ama Mensah", here })));
}

beforeEach(async () => {
  await resetDb();
  jar.clear();
  afterQueue.length = 0;
  mailbox().length = 0;
  for (const k of [...reqHeaders.keys()]) reqHeaders.delete(k);
  reqHeaders.set("x-forwarded-for", `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`);
  process.env.OTP_TEST_MODE = "1";
  process.env.TRUSTED_PROXY_HOPS = "1"; // the random x-forwarded-for above is the client IP
});

describe("sign-up", () => {
  it("keeps the pending token and email in short-lived httpOnly cookies, never in the URL", async () => {
    const to = await run(actions.signUpAction(form({ email: "ama@example.com", password: PASSWORD, role: "BUYER", here: "/listings?q=sofa", next: "/requests/new" })));
    expect(to).toBe("/listings?q=sofa&auth=code&next=%2Frequests%2Fnew");
    expect(to).not.toContain("ama");
    for (const name of ["nd_pending", "nd_auth_email", "nd_auth_flow"]) {
      expect(jar.get(name)?.opts).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 900 });
    }
    expect(cookie("nd_auth_email")).toBe("ama@example.com");
    expect(cookie("nd_auth_flow")).toBe("signup:BUYER");
  });

  it("sends the code mail only after the response (after())", async () => {
    await run(actions.signUpAction(form({ email: "ama@example.com", password: PASSWORD, role: "BUYER" })));
    expect(mailbox()).toHaveLength(0);
    expect(afterQueue).toHaveLength(1);
    await flush();
    expect(mailbox()).toHaveLength(1);
  });

  it("verifies, signs in, trusts the device, clears the flow cookies and sends a seller to coverage", async () => {
    expect(await signUp("esi@example.com", "SELLER")).toBe("/seller/coverage");
    expect(cookie("sid")).toEqual(expect.any(String));
    expect(cookie("nd_dev")).toEqual(expect.any(String));
    for (const name of ["nd_pending", "nd_auth_email", "nd_auth_flow"]) expect(jar.has(name)).toBe(false);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "esi@example.com" } });
    expect(user.primaryRole).toBe("SELLER");
  });

  it("sends a buyer back to the safe next (or the page itself)", async () => {
    await run(actions.signUpAction(form({ email: "kofi@example.com", password: PASSWORD, role: "BUYER", next: "/requests/new" })));
    expect(await run(actions.verifySignUpAction(form({ code: "000000", name: "Kofi", next: "/requests/new" })))).toBe("/requests/new");
    jar.clear();
    expect(await signUp("yaw@example.com", "BUYER", "/listings")).toBe("/listings");
  });

  it("maps service errors to the step with an error code", async () => {
    expect(await run(actions.signUpAction(form({ email: "x@example.com", password: "short", role: "BUYER" })))).toBe(
      "/?auth=signup&error=too_short",
    );
    expect(await run(actions.signUpAction(form({ email: "nope", password: PASSWORD, role: "BUYER" })))).toBe(
      "/?auth=signup&error=invalid_email",
    );
    expect(await run(actions.signUpAction(form({ email: "x@example.com", password: PASSWORD, role: "ADMIN" })))).toBe(
      "/?auth=signup&error=invalid_role",
    );
  });

  it("a wrong code or a missing pending cookie fails with invalid_code", async () => {
    await run(actions.signUpAction(form({ email: "ama@example.com", password: PASSWORD, role: "BUYER" })));
    expect(await run(actions.verifySignUpAction(form({ code: "123456", name: "Ama" })))).toBe("/?auth=code&error=invalid_code");
    jar.delete("nd_pending");
    expect(await run(actions.verifySignUpAction(form({ code: "000000", name: "Ama" })))).toBe("/?auth=code&error=invalid_code");
    expect(cookie("sid")).toBeUndefined();
  });

  it("drops an unsafe next and here", async () => {
    const to = await run(actions.signUpAction(form({ email: "a@example.com", password: PASSWORD, role: "BUYER", next: "//evil.com", here: "https://evil.com" })));
    expect(to).toBe("/?auth=code");
  });
});

describe("sign-in", () => {
  beforeEach(async () => {
    await signUp("ama@example.com", "BUYER");
    jar.clear(); // a fresh browser
  });

  it("asks for a code on a new device, then trusts it", async () => {
    expect(await run(actions.signInAction(form({ email: "ama@example.com", password: PASSWORD, next: "/inbox" })))).toBe(
      "/?auth=code&next=%2Finbox",
    );
    expect(cookie("sid")).toBeUndefined();
    await flush();
    expect(await run(actions.verifySignInAction(form({ code: "000000", next: "/inbox" })))).toBe("/inbox");
    expect(cookie("sid")).toEqual(expect.any(String));
    expect(cookie("nd_dev")).toEqual(expect.any(String));
    expect(jar.has("nd_auth_email")).toBe(false);
  });

  it("skips the code on a trusted device and slides the device cookie", async () => {
    await run(actions.signInAction(form({ email: "ama@example.com", password: PASSWORD })));
    await run(actions.verifySignInAction(form({ code: "000000" })));
    const device = cookie("nd_dev")!;
    jar.delete("sid");
    jar.set("nd_dev", { value: device }); // no options: proves the action sets it again
    expect(await run(actions.signInAction(form({ email: "ama@example.com", password: PASSWORD, here: "/listings" })))).toBe(
      "/listings",
    );
    expect(jar.get("nd_dev")).toMatchObject({ value: device, opts: { httpOnly: true, maxAge: 60 * 86_400 } });
    expect(cookie("sid")).toEqual(expect.any(String));
  });

  it("wrong password and unknown email give the identical result", async () => {
    const a = await run(actions.signInAction(form({ email: "ama@example.com", password: "wrong password!" })));
    const b = await run(actions.signInAction(form({ email: "nobody@example.com", password: "wrong password!" })));
    expect(a).toBe("/?auth=signin&error=wrong_credentials");
    expect(b).toBe(a);
  });

  it("a wrong code stays on the code step", async () => {
    await run(actions.signInAction(form({ email: "ama@example.com", password: PASSWORD })));
    expect(await run(actions.verifySignInAction(form({ code: "999999" })))).toBe("/?auth=code&error=invalid_code");
  });
});

describe("password reset", () => {
  it("looks the same for known and unknown emails, mails after the response, then resets", async () => {
    await signUp("ama@example.com", "BUYER");
    jar.clear();
    mailbox().length = 0;
    const known = await run(actions.startResetAction(form({ email: "ama@example.com" })));
    const unknown = await run(actions.startResetAction(form({ email: "nobody@example.com" })));
    expect(known).toBe("/?auth=code");
    expect(unknown).toBe(known);
    expect(mailbox()).toHaveLength(0);
    await flush();
    expect(mailbox().map((m) => m.to)).toEqual(["ama@example.com"]);

    jar.set("nd_auth_email", { value: "ama@example.com" });
    jar.set("nd_auth_flow", { value: "reset" });
    expect(await run(actions.completeResetAction(form({ code: "000000", password: "short" })))).toBe("/?auth=code&error=too_short");
    expect(await run(actions.completeResetAction(form({ code: "000000", password: "a brand new passphrase", here: "/x" })))).toBe("/x");
    expect(cookie("sid")).toEqual(expect.any(String));
  });

  it("resend on the reset flow sends again; on sign-in it asks for the password", async () => {
    jar.set("nd_auth_email", { value: "ama@example.com" });
    jar.set("nd_auth_flow", { value: "reset" });
    expect(await run(actions.resendCodeAction(form({})))).toBe("/?auth=code&notice=resent");
    jar.set("nd_auth_flow", { value: "signin" });
    expect(await run(actions.resendCodeAction(form({ next: "/inbox" })))).toBe("/?auth=signin&next=%2Finbox&notice=resend");
    jar.set("nd_auth_flow", { value: "signup:SELLER" });
    expect(await run(actions.resendCodeAction(form({})))).toBe("/?auth=signup&notice=resend");
  });
});

describe("chooseRoleAction", () => {
  async function signedInWithoutRole() {
    const user = await prisma.user.create({ data: { email: "g@example.com", name: "G" } });
    const { createSession } = await import("@/lib/auth/session");
    jar.set("sid", { value: await createSession(user.id) });
    return user;
  }

  it("a buyer goes to the safe next; roles are BUYER", async () => {
    const user = await signedInWithoutRole();
    expect(await run(actions.chooseRoleAction(form({ role: "BUYER", next: "/requests/new", here: "/requests/new" })))).toBe("/requests/new");
    const u = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(u.primaryRole).toBe("BUYER");
    expect(u.roles).toEqual(["BUYER"]);
  });

  it("a seller or importer goes to coverage; roles are BUYER plus the choice", async () => {
    const user = await signedInWithoutRole();
    expect(await run(actions.chooseRoleAction(form({ role: "IMPORTER", next: "/" })))).toBe("/seller/coverage");
    const u = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect([...u.roles].sort()).toEqual(["BUYER", "IMPORTER"]);
  });

  it("runs safeNext on next", async () => {
    await signedInWithoutRole();
    expect(await run(actions.chooseRoleAction(form({ role: "BUYER", next: "/.//evil.com" })))).toBe("/");
  });

  it("rejects an unknown role and needs a session", async () => {
    await signedInWithoutRole();
    expect(await run(actions.chooseRoleAction(form({ role: "ADMIN" })))).toBe("/?auth=role&error=invalid_role");
    jar.clear();
    expect(await run(actions.chooseRoleAction(form({ role: "BUYER" })))).toBe("/?auth=signin");
  });

  it("never overwrites a role already chosen", async () => {
    const user = await signedInWithoutRole();
    await prisma.user.update({ where: { id: user.id }, data: { primaryRole: "BUYER", roles: ["BUYER"] } });
    expect(await run(actions.chooseRoleAction(form({ role: "SELLER" })))).toBe("/");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).primaryRole).toBe("BUYER");
  });
});

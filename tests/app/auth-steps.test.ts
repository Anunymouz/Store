import { describe, expect, it } from "vitest";
import {
  authMessage,
  clientIp,
  closeHref,
  hereFrom,
  maskEmail,
  parseFlow,
  parseStep,
  stepUrl,
} from "@/app/auth/steps";

describe("parseStep", () => {
  it.each(["signin", "signup", "code", "role", "reset"])("accepts %s", (s) => expect(parseStep(s)).toBe(s));
  it.each([undefined, "", "SIGNIN", "constructor", ["signin"]])("rejects %j", (s) => expect(parseStep(s)).toBeNull());
});

describe("hereFrom", () => {
  it("rebuilds the page path without the card's own params", () => {
    expect(hereFrom(["requests", "new"], { auth: "signin", next: "/requests/new", error: "x", notice: "y", q: "sofa" })).toBe(
      "/requests/new?q=sofa",
    );
  });
  it("is / at the root", () => expect(hereFrom(undefined, { auth: "signin" })).toBe("/"));
  it("encodes path segments", () => expect(hereFrom(["a b", "c?d"], {})).toBe("/a%20b/c%3Fd"));
  it("keeps repeated params", () => expect(hereFrom([], { tag: ["a", "b"] })).toBe("/?tag=a&tag=b"));
});

describe("stepUrl", () => {
  it("adds auth, next and error to the page", () => {
    expect(stepUrl("/listings?q=sofa", "code", { next: "/requests/new", error: "invalid_code" })).toBe(
      "/listings?q=sofa&auth=code&next=%2Frequests%2Fnew&error=invalid_code",
    );
  });
  it("leaves out empty extras", () => expect(stepUrl("/", "signin", {})).toBe("/?auth=signin"));
  it("adds a notice", () => expect(stepUrl("/", "signin", { notice: "resend" })).toBe("/?auth=signin&notice=resend"));
});

describe("closeHref", () => {
  it("returns to the page without the card", () => expect(closeHref("/listings?q=sofa", null)).toBe("/listings?q=sofa"));
  it("goes home when the card guards this very page (next is the same path)", () => {
    expect(closeHref("/requests/new", "/requests/new?title=sofa")).toBe("/");
  });
  it("stays when next points elsewhere", () => expect(closeHref("/listings", "/requests/new")).toBe("/listings"));
});

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => expect(maskEmail("ama@example.com")).toBe("a•••@example.com"));
  it("handles a one-letter local part", () => expect(maskEmail("a@x.io")).toBe("a•••@x.io"));
  it("hides anything that is not an email", () => expect(maskEmail("nope")).toBe("your email"));
});

describe("parseFlow", () => {
  it("reads sign-in and reset", () => {
    expect(parseFlow("signin")).toEqual({ kind: "signin" });
    expect(parseFlow("reset")).toEqual({ kind: "reset" });
  });
  it("reads sign-up with its role", () => expect(parseFlow("signup:SELLER")).toEqual({ kind: "signup", role: "SELLER" }));
  it("rejects anything else", () => {
    expect(parseFlow("signup:ADMIN")).toBeNull();
    expect(parseFlow(undefined)).toBeNull();
    expect(parseFlow("x")).toBeNull();
  });
});

describe("authMessage", () => {
  it("uses the exact binding copy", () => {
    expect(authMessage("wrong_credentials")).toBe("Email or password is wrong.");
    expect(authMessage("invalid_code")).toBe("That code didn't work. Check it or ask for a new one.");
    expect(authMessage("rate_limited")).toBe("Too many tries. Wait a few minutes and try again.");
    expect(authMessage("oauth_failed")).toBe("Google or Apple sign-in didn't work. Try again or use email.");
  });
  it.each(["invalid_email", "too_short", "too_common", "too_long", "invalid_role", "invalid_name"])("has copy for %s", (c) =>
    expect(authMessage(c)).toEqual(expect.any(String)),
  );
  it("ignores unknown and prototype keys", () => {
    expect(authMessage("constructor")).toBeUndefined();
    expect(authMessage(undefined)).toBeUndefined();
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for value", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" }))).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip", () => expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8"));
  it("is undefined when absent", () => expect(clientIp(new Headers())).toBeUndefined());
});

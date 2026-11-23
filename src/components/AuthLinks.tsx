import Link from "next/link";
import { Suspense } from "react";
import { Inbox } from "lucide-react";
import { SignInLink } from "@/components/SignInLink";
import { UnreadCount } from "@/components/UnreadCount";
import { currentUser } from "@/lib/auth/session";

/** Header text link: ink, soft surface on hover, pressed state. Shared with the shell's "Sell". */
export const headerLink =
  "flex min-h-11 items-center gap-1.5 rounded-pill px-3.5 text-[15px] font-semibold text-ink no-underline transition-colors hover:bg-surface hover:text-teal-deep active:bg-line";

/**
 * Signed out: "Sign in" (opens the auth card on this page). Signed in: Inbox (laptop) and Account;
 * logging out lives on the account page.
 */
export async function AuthLinks() {
  const user = await currentUser();
  if (!user) return <SignInLink className={headerLink} />;
  return (
    <>
      <Link href="/inbox" className={`${headerLink} hidden lg:flex`}>
        <Inbox size={18} aria-hidden="true" />
        Inbox
        <Suspense fallback={null}>
          <UnreadCount />
        </Suspense>
      </Link>
      <Link href="/account" className={`${headerLink} hidden md:flex`}>
        Account
      </Link>
    </>
  );
}

/** Holds the space while the session is read, without guessing signed in or out. */
export function AuthLinksFallback() {
  return <span aria-hidden="true" className="block h-11 w-[76px]" />;
}

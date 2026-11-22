import Link from "next/link";
import { currentUser } from "@/lib/auth/session";
import { logout } from "@/app/login/actions";

const linkClass = "flex min-h-11 items-center rounded px-2 text-white hover:underline";

export async function AuthLinks() {
  const user = await currentUser();
  if (!user) {
    return (
      <Link href="/login" className={linkClass}>
        Sign in
      </Link>
    );
  }
  return (
    <>
      <Link href="/onboarding" className={linkClass}>
        Account
      </Link>
      <form action={logout}>
        <button type="submit" className={`${linkClass} cursor-pointer`}>
          Log out
        </button>
      </form>
    </>
  );
}

export function AuthLinksFallback() {
  return (
    <Link href="/onboarding" className={linkClass}>
      Account
    </Link>
  );
}

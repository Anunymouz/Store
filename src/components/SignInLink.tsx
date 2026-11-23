"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** "Sign in" opens the auth card on the current page (`?auth=signin`), keeping the page's own params. */
export function SignInLink({ className }: { className: string }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const next = new URLSearchParams(sp);
  next.set("auth", "signin");
  return (
    <Link href={`${pathname}?${next.toString()}`} scroll={false} className={className}>
      Sign in
    </Link>
  );
}

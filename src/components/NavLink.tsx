"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";

type Props = { href: string; className: string; children: React.ReactNode };

/**
 * Bottom-bar item that marks itself current for its own section (`/` only matches exactly).
 * The pathname is request data on dynamic routes, so the prerendered shell shows the plain link.
 */
export function NavLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={props.href} className={props.className}>
          {props.children}
        </Link>
      }
    >
      <ActiveLink {...props} />
    </Suspense>
  );
}

function ActiveLink({ href, className, children }: Props) {
  const pathname = usePathname();
  const on = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={on ? "page" : undefined} data-on={on ? "" : undefined} className={className}>
      {children}
    </Link>
  );
}

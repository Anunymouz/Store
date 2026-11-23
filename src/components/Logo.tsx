import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2 text-white no-underline" aria-label="Needam home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/needam-mark-white.svg" alt="" width={32} height={32} className="h-8 w-8" />
      <span className="font-display text-2xl">needam</span>
    </Link>
  );
}

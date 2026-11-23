import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      aria-label="Needam home"
      className="flex min-h-11 items-center gap-2 rounded-lg text-teal no-underline transition-opacity hover:opacity-85 lg:gap-2.5"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/needam-mark.svg" alt="" width={34} height={34} className="size-[30px] lg:size-[34px]" />
      <span className="font-display text-[24px] leading-none tracking-[-0.8px] lg:text-[28px]">needam</span>
    </Link>
  );
}

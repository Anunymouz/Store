"use client";

import Link from "next/link";
import { useEffect } from "react";
import { gutter } from "@/components/gutter";
import { Button, buttonClass } from "@/components/ui/Button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={`${gutter} pb-16 pt-10 lg:pt-16`}>
      <div className="flex max-w-xl flex-col items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/needam-mark.svg" alt="" width={56} height={56} className="size-14" />
        <h1 className="font-display text-balance text-[30px] leading-tight tracking-[-0.03em] text-ink md:text-[38px]">
          Something went wrong
        </h1>
        <p className="text-lg text-muted">We hit a problem on our side. Try again, or go back to the home page.</p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button type="button" onClick={() => retry()}>
            Try again
          </Button>
          <Link href="/" className={buttonClass("outline", "md", "no-underline")}>
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/Button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-col items-start gap-4 px-4 py-12">
      <h1 className="text-3xl font-bold text-teal">Something went wrong</h1>
      <p className="text-muted">We hit a problem on our side. Please try again.</p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
        <Link href="/" className="flex min-h-11 items-center rounded-lg border border-teal bg-white px-5 font-bold text-teal">
          Home
        </Link>
      </div>
    </main>
  );
}

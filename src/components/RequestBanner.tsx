import Link from "next/link";

export function RequestBanner({ title }: { title?: string }) {
  const href = title ? `/requests/new?title=${encodeURIComponent(title)}` : "/requests/new";
  return (
    <section className="on-dark flex flex-col gap-3 rounded-2xl bg-teal p-4 text-white sm:flex-row sm:items-center sm:justify-between">
      <p className="text-lg font-bold">Can&apos;t find it? Post a request and sellers come to you.</p>
      <Link
        href={href}
        className="flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-amber px-5 font-bold text-ink"
      >
        Post a request
      </Link>
    </section>
  );
}

/** Shared frame for the footer pages: a readable column (about 70 characters) with Bricolage headings. */
export function InfoPage({ title, intro, draft, children }: {
  title: string;
  intro?: string;
  draft?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-8 md:px-8 md:pt-12 lg:px-20">
      <article className="max-w-[70ch] text-[17px] leading-relaxed text-ink [&_a]:text-teal [&_a]:underline [&_h2]:font-display [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:text-balance [&_h2]:text-ink [&_h3]:font-display [&_h3]:mt-6 [&_h3]:text-lg [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-6">
        <h1 className="font-display text-balance text-4xl leading-tight md:text-5xl">{title}</h1>
        {draft && (
          <p
            role="note"
            className="mt-6 rounded-[var(--radius-card)] border border-amber bg-amber-tint px-4 py-3 font-semibold text-ink"
          >
            Draft — to be reviewed by a lawyer before launch
          </p>
        )}
        {intro && <p className="mt-5 text-xl leading-snug text-muted">{intro}</p>}
        {children}
      </article>
    </main>
  );
}

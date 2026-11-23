/** "Continue with Google / Apple" in each brand's own style. Disabled with "Coming soon" until configured. */

export type Providers = { google: boolean; apple: boolean };

const base =
  "flex h-[50px] w-full items-center justify-center gap-2.5 rounded-pill text-[15px] font-semibold no-underline transition-[background-color,border-color,transform]";

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.5 14.5 0 0 1 9.5 24c0-1.59.28-3.14.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.77.9 7.35 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.8-.9-3-.8C6.9 7.3 5.5 8.2 4.7 9.6c-1.6 2.8-.4 6.9 1.1 9.2.8 1.1 1.7 2.3 2.8 2.3 1.1 0 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-1.1 2.7-2.2.9-1.3 1.2-2.5 1.2-2.6 0 0-2.1-.8-2.1-3.7zM14.2 5.6c.6-.8 1.1-1.8.9-2.9-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.8 1 0 2-.6 2.6-1.3z"
      />
    </svg>
  );
}

function Provider({ slug, label, enabled, returnTo, className, mark }: {
  slug: "google" | "apple";
  label: string;
  enabled: boolean;
  returnTo: string;
  className: string;
  mark: React.ReactNode;
}) {
  if (!enabled) {
    return (
      <span aria-disabled="true" className={`${base} ${className} cursor-not-allowed opacity-60`}>
        {mark}
        {label}
        <span className="rounded-pill bg-current/10 px-2 py-0.5 text-[12px] font-bold">Coming soon</span>
      </span>
    );
  }
  // A plain link: the start route redirects to the provider, so it must not be prefetched.
  return (
    <a href={`/auth/${slug}/start?next=${encodeURIComponent(returnTo)}`} className={`${base} ${className} motion-safe:active:scale-[0.98]`}>
      {mark}
      {label}
    </a>
  );
}

export function ProviderButtons({ providers, returnTo }: { providers: Providers; returnTo: string }) {
  return (
    <div className="flex flex-col gap-2.5">
      <Provider
        slug="google"
        label="Continue with Google"
        enabled={providers.google}
        returnTo={returnTo}
        mark={<GoogleMark />}
        className="border-[1.5px] border-field bg-white text-ink hover:border-ink/60 hover:bg-surface"
      />
      <Provider
        slug="apple"
        label="Continue with Apple"
        enabled={providers.apple}
        returnTo={returnTo}
        mark={<AppleMark />}
        className="bg-black text-white hover:bg-ink"
      />
    </div>
  );
}

export function EmailDivider() {
  return (
    <div className="flex items-center gap-2.5 text-[13px] text-muted">
      <span className="h-px flex-1 bg-ink/15" />
      or with email
      <span className="h-px flex-1 bg-ink/15" />
    </div>
  );
}

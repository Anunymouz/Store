/** Up to two initials from a display name ("Kofi Buyer" → "KB"); "?" when there is no name. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length === 0 ? "?" : parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

const SIZE = { md: "size-11 text-[15px]", lg: "size-14 text-lg" } as const;

/** Initials in a teal-tint circle. Decorative: the name is always written next to it. */
export function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof SIZE }) {
  return (
    <span
      aria-hidden="true"
      className={`font-display flex shrink-0 items-center justify-center rounded-full bg-board-sub tracking-normal text-teal-deep ${SIZE[size]}`}
    >
      {initials(name)}
    </span>
  );
}

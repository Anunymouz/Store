/**
 * The Needam mark drawn inline so its parts can move (brand/README.md): the four arrows come in, then the bag
 * pops. Same geometry and colours as brand/needam-mark.svg and its white version; still under reduced motion.
 */
export function ArrowsMark({ tone, className = "" }: { tone: "white" | "teal"; className?: string }) {
  const stroke = {
    fill: "none",
    stroke: tone === "white" ? "#FFFFFF" : "#0B7A6F",
    strokeWidth: 5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <polyline className="splash-arrow splash-arrow-top" points="24,4 32,12 40,4" {...stroke} />
      <polyline className="splash-arrow splash-arrow-right" points="60,24 52,32 60,40" {...stroke} />
      <polyline className="splash-arrow splash-arrow-bottom" points="24,60 32,52 40,60" {...stroke} />
      <polyline className="splash-arrow splash-arrow-left" points="4,24 12,32 4,40" {...stroke} />
      <g className="splash-bag">
        <path d="M27.5 29.5v-2.5a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="#FFB020" strokeWidth={3} strokeLinecap="round" />
        <rect x="23" y="29" width="18" height="14" rx="3" fill="#FFB020" />
      </g>
    </svg>
  );
}

import { CircleAlert, CircleCheck } from "lucide-react";

/**
 * A message in the page flow. `alert` (amber, announced at once) for problems and refusals; `status`
 * (teal tint, announced politely) for things that worked. `polite` keeps the amber look but announces as a status.
 */
export function Notice({
  tone,
  polite = false,
  children,
  className = "",
}: {
  tone: "alert" | "status";
  /** Keep the look of `tone` but announce politely (role=status): for standing facts, not fresh problems. */
  polite?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const alert = tone === "alert";
  const Icon = alert ? CircleAlert : CircleCheck;
  return (
    <p
      role={polite ? "status" : tone}
      className={`flex items-start gap-2.5 rounded-xl border p-3 font-semibold text-ink ${alert ? "border-amber bg-amber-tint" : "border-teal/30 bg-board-sub"} ${className}`.trim()}
    >
      <Icon size={20} aria-hidden="true" className={`mt-px shrink-0 ${alert ? "text-ink" : "text-teal"}`} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

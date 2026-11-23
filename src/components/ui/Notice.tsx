import { CircleAlert, CircleCheck } from "lucide-react";

/**
 * A message in the page flow. `alert` (amber, announced at once) for problems and refusals; `status`
 * (teal tint, announced politely) for things that worked.
 */
export function Notice({ tone, children, className = "" }: { tone: "alert" | "status"; children: React.ReactNode; className?: string }) {
  const alert = tone === "alert";
  const Icon = alert ? CircleAlert : CircleCheck;
  return (
    <p
      role={tone}
      className={`flex items-start gap-2.5 rounded-xl border p-3 font-semibold text-ink ${alert ? "border-amber bg-amber-tint" : "border-teal/30 bg-board-sub"} ${className}`.trim()}
    >
      <Icon size={20} aria-hidden="true" className={`mt-px shrink-0 ${alert ? "text-ink" : "text-teal"}`} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

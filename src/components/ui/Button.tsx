export type ButtonVariant = "primary" | "amber" | "ink" | "ghost" | "outline" | "danger" | "danger-outline";
export type ButtonSize = "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-teal text-white hover:bg-teal-deep",
  amber: "bg-amber text-ink hover:brightness-95",
  ink: "bg-ink text-white hover:bg-teal-deep",
  ghost: "bg-transparent text-teal hover:bg-teal/10",
  outline: "border border-teal bg-white text-teal hover:bg-teal/10",
  /** Irreversible actions (sign out everywhere): the outline opens a confirm, the solid one confirms. */
  danger: "bg-danger text-white hover:brightness-90",
  "danger-outline": "border border-danger bg-white text-danger hover:bg-danger/10",
};
const SIZE: Record<ButtonSize, string> = {
  md: "min-h-[44px] px-5 text-[15px]",
  lg: "min-h-[52px] px-7 text-base",
};

/** Class string shared by <Button> and link-styled buttons. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra = ""): string {
  return `font-display inline-flex cursor-pointer items-center justify-center gap-2 rounded-pill transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${SIZE[size]} ${VARIANT[variant]} ${extra}`.trim();
}

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return <button {...props} className={buttonClass(variant, size, className)} />;
}

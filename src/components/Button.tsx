import { Button as UiButton, type ButtonVariant } from "@/components/ui/Button";

/** Plan 1 API kept: "accent" is the amber button. New code should import from "@/components/ui/Button". */
export function Button({
  variant = "primary",
  ...props
}: Omit<React.ComponentProps<typeof UiButton>, "variant"> & { variant?: ButtonVariant | "accent" }) {
  // Plan 1 "ghost" was a bordered button; that is now the "outline" variant.
  const mapped = variant === "accent" ? "amber" : variant === "ghost" ? "outline" : variant;
  return <UiButton {...props} variant={mapped} />;
}

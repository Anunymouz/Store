import { Button as UiButton, type ButtonVariant } from "@/components/ui/Button";

/** Plan 1 API kept: "accent" is the amber button. New code should import from "@/components/ui/Button". */
export function Button({
  variant = "primary",
  ...props
}: Omit<React.ComponentProps<typeof UiButton>, "variant"> & { variant?: ButtonVariant | "accent" }) {
  return <UiButton {...props} variant={variant === "accent" ? "amber" : variant} />;
}

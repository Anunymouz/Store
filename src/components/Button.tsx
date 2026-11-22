export function Button({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "accent" | "ghost" }) {
  const styles = {
    primary: "bg-teal text-white",
    accent: "bg-amber text-ink",
    ghost: "border border-teal text-teal bg-white",
  }[variant];
  return (
    <button
      {...props}
      className={`min-h-11 cursor-pointer rounded-lg px-5 font-bold ${styles} ${className}`}
    />
  );
}

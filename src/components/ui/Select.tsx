export function Select({
  label,
  id,
  hint,
  error,
  children,
  className = "",
  ...select
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string; hint?: string; error?: string }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...select}
        className={`min-h-[44px] rounded-xl border bg-white px-3 text-ink ${error ? "border-red-700" : "border-field"} ${className}`}
      >
        {children}
      </select>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Multi-line field matching Input: label above, optional hint or error below, 3:1 field border. */
export function Textarea({
  label,
  id,
  hint,
  error,
  className = "",
  ...textarea
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; id: string; hint?: string; error?: string }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...textarea}
        className={`min-h-[96px] rounded-xl border bg-white px-3 py-2.5 text-ink placeholder:text-muted ${error ? "border-red-700" : "border-field"} ${className}`}
      />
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

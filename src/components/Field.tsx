export function Field({
  label,
  id,
  hint,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; id: string; hint?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        {...input}
        className="min-h-11 rounded-lg border border-teal/40 bg-white px-3 text-ink"
      />
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}

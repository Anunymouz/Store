export function Select({
  label,
  id,
  children,
  ...select
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; id: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <select
        id={id}
        {...select}
        className="min-h-11 rounded-lg border border-teal/40 bg-white px-3 text-ink"
      >
        {children}
      </select>
    </div>
  );
}

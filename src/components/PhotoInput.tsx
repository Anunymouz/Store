"use client";

import { useState } from "react";
import { MAX_IMAGE_BYTES } from "@/lib/config";

/** Friendly pre-submit check; the server enforces the same limits. Returns a message, or null when fine. */
export function checkPhotos(files: { name: string; size: number }[], max: number): string | null {
  if (files.length > max) return `You can add up to ${max} photos. Please pick fewer.`;
  const mb = MAX_IMAGE_BYTES / (1024 * 1024);
  const big = files.find((f) => f.size > MAX_IMAGE_BYTES);
  if (big) return `${big.name} is too large. Each photo can be up to ${mb}MB.`;
  const total = files.reduce((n, f) => n + f.size, 0);
  if (total > max * MAX_IMAGE_BYTES) return `Those photos add up to too much. Keep the total under ${max * mb}MB.`;
  return null;
}

/** File input for photos that warns about too many or too large photos before the form is submitted. */
export function PhotoInput({ id = "photos", name = "photos", max, disabled }: { id?: string; name?: string; max: number; disabled?: boolean }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <>
      <input
        id={id}
        name={name}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        disabled={disabled}
        className="min-w-0 rounded-xl border border-dashed border-field bg-surface p-3 text-sm text-muted file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-pill file:border file:border-solid file:border-teal file:bg-white file:px-4 file:font-display file:text-[15px] file:text-teal hover:file:bg-teal/10 disabled:opacity-50 disabled:file:cursor-not-allowed"
        aria-describedby={message ? `${id}-problem` : undefined}
        onChange={(e) => {
          const problem = checkPhotos(Array.from(e.currentTarget.files ?? []), max);
          if (problem) e.currentTarget.value = ""; // nothing is sent until they choose again
          setMessage(problem);
        }}
      />
      {message ? (
        <p id={`${id}-problem`} role="alert" className="rounded-xl border border-amber bg-amber-tint p-3 text-sm font-semibold text-ink">
          {message}
        </p>
      ) : null}
    </>
  );
}

"use client";

import { Trash2, Undo2 } from "lucide-react";

/**
 * The photos a listing already has. Removing one only marks it (and can be undone) until the form is saved;
 * each marked photo is sent as `removePhotoIds`. The first photo left is the cover.
 */
export function CurrentPhotos({
  photos,
  removed,
  onChange,
}: {
  photos: { id: string; url: string }[];
  removed: string[];
  onChange: (removed: string[]) => void;
}) {
  const coverId = photos.find((p) => !removed.includes(p.id))?.id;
  return (
    <fieldset className="flex min-w-0 flex-col gap-1">
      <legend className="mb-1 text-sm font-bold">Current photos</legend>
      <ul className="grid grid-cols-3 gap-3">
        {photos.map((p, i) => {
          const gone = removed.includes(p.id);
          return (
            <li key={p.id} className="flex min-w-0 flex-col gap-1">
              <div className="relative aspect-square overflow-hidden rounded-[10px] bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Photo ${i + 1}`} className={`size-full object-cover ${gone ? "opacity-30 grayscale" : ""}`} />
                {gone || p.id === coverId ? (
                  <span className={`absolute left-1.5 top-1.5 rounded-pill px-2 py-0.5 text-xs font-bold ${gone ? "bg-danger text-white" : "bg-ink text-white"}`}>
                    {gone ? "Removing" : "Cover"}
                  </span>
                ) : null}
              </div>
              {gone ? <input type="hidden" name="removePhotoIds" value={p.id} /> : null}
              <button
                type="button"
                aria-label={gone ? `Keep photo ${i + 1}` : `Remove photo ${i + 1}`}
                onClick={() => onChange(gone ? removed.filter((id) => id !== p.id) : [...removed, p.id])}
                className={`inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-pill text-sm font-semibold ${gone ? "text-teal hover:bg-teal/10" : "text-danger hover:bg-danger/10"}`}
              >
                {gone ? <Undo2 size={16} aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
                {gone ? "Keep" : "Remove"}
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

"use client";

import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const LENGTH = 6;

/**
 * One real input (`autocomplete="one-time-code"`, so paste and SMS/email autofill work), drawn as six boxes
 * once JS is running. Without JS the same input shows as a single wide, spaced-out field.
 */
export function CodeInput({ id, name }: { id: string; name: string }) {
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, LENGTH - 1);

  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={LENGTH}
        required
        data-autofocus
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className={
          hydrated
            ? "absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
            : "font-display h-[58px] w-full rounded-xl border-[1.5px] border-field bg-white text-center text-[26px] tracking-[0.5em] text-ink"
        }
      />
      {hydrated ? (
        <div aria-hidden="true" className="grid grid-cols-6 gap-2">
          {Array.from({ length: LENGTH }, (_, i) => (
            <span
              key={i}
              className={`font-display flex h-[58px] items-center justify-center rounded-xl border-[1.5px] bg-white text-[26px] text-ink transition-[border-color,box-shadow] ${
                focused && i === active ? "border-teal shadow-[0_0_0_3px_rgba(11,122,111,.16)]" : "border-field"
              }`}
            >
              {value[i] ?? ""}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

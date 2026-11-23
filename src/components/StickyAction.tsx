/**
 * Holds a form's primary button. Below 1024px (while the bottom bar shows) it sticks to the bottom of the
 * screen on top of the bar (--bottom-nav-h plus the safe-area inset), padded so the button clears the bar's raised
 * Request button; from 1024px it sits in the flow. The white fade keeps fields readable as they scroll under it.
 */
export function StickyAction({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom))] z-20 -mx-4 bg-linear-to-t from-white from-70% to-white/0 px-4 pb-4 pt-5 lg:static lg:mx-0 lg:bg-none lg:px-0 lg:pb-0 lg:pt-2">
      {children}
    </div>
  );
}

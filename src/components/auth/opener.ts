/**
 * The control that opened the auth card, so focus can go back to it when the card closes. Openers call
 * rememberOpener on click; the card reads it when it mounts and forgets it once focus is restored (read,
 * not taken, so React's double-run of effects in development does not lose it). Client-only module state.
 */
let opener: HTMLElement | null = null;

export function rememberOpener(el: HTMLElement): void {
  opener = el;
}

export const currentOpener = (): HTMLElement | null => opener;

export function forgetOpener(): void {
  opener = null;
}

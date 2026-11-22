/**
 * Parses a user-entered cedi amount into integer pesewas.
 * Accepts '3000', '3,000', '3000.50', 'GH₵ 3,000', 'GHS 3000', 'ghc3000', '3k', '1.5k'.
 * Returns null for negatives, garbage, empty input, or more than 2 decimal places.
 */
export function parseCedisToPesewas(input: string): number | null {
  let s = input.trim().toLowerCase();
  s = s.replace(/^(gh₵|ghs|ghc|₵)\s*/, "");
  s = s.replace(/\s+/g, "");
  let multiplier = 1;
  if (s.endsWith("k")) {
    multiplier = 1000;
    s = s.slice(0, -1);
  }
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(s)) return null;
  s = s.replace(/,/g, "");
  const [whole, frac = ""] = s.split(".");
  if (frac.length > 2) return null;
  const pesewas = (Number(whole) * 100 + Number(frac.padEnd(2, "0"))) * multiplier;
  return Number.isSafeInteger(pesewas) ? pesewas : null;
}

/** 300000 -> 'GH₵3,000'; 300050 -> 'GH₵3,000.50'. */
export function formatPesewas(p: number): string {
  const whole = Math.trunc(p / 100);
  const frac = Math.abs(p % 100);
  const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac === 0 ? `GH₵${grouped}` : `GH₵${grouped}.${frac.toString().padStart(2, "0")}`;
}

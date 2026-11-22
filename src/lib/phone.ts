const MOBILE_PREFIXES = ["20", "23", "24", "25", "26", "27", "28", "50", "53", "54", "55", "56", "57", "59"];

/** Normalizes a Ghana mobile number to E.164 (+233XXXXXXXXX), or null if not a valid mobile. */
export function normalizeGhanaPhone(input: string): string | null {
  const cleaned = input.replace(/[\s\-()]/g, "");
  if (!/^\+?\d+$/.test(cleaned)) return null;
  let digits = cleaned.replace(/^\+/, "");
  if (digits.startsWith("233")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length !== 9 || !MOBILE_PREFIXES.includes(digits.slice(0, 2))) return null;
  return `+233${digits}`;
}

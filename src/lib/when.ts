const ZONE = "Africa/Accra";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const time = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" });
const dayMonth = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, day: "numeric", month: "short" });
const dayMonthYear = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, day: "numeric", month: "short", year: "numeric" });

/** A compact Accra-time stamp for lists and chat: "09:05" today, "Yesterday", "4 Mar" this year, else "31 Dec 2025". */
export function shortWhen(date: Date, now: Date = new Date()): string {
  const day = dayKey.format(date);
  if (day === dayKey.format(now)) return time.format(date);
  if (day === dayKey.format(new Date(now.getTime() - 86_400_000))) return "Yesterday";
  if (day.slice(0, 4) === dayKey.format(now).slice(0, 4)) return dayMonth.format(date);
  return dayMonthYear.format(date);
}

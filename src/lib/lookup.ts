/** Own-property lookup for user-supplied keys (`?error=constructor` must not hit Object.prototype). */
export function lookup(map: Record<string, string>, key: unknown): string | undefined {
  return typeof key === "string" && Object.hasOwn(map, key) ? map[key] : undefined;
}

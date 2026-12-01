/** Type guards for reading untrusted data (storage, feeds, push payloads) without unchecked casts. */

/** `true` for a non-null object that is not an array, so its fields can be read as `unknown`. */
export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `true` when `value` is one of `options`. */
export function isOneOf<const T extends string>(options: readonly T[], value: unknown): value is T {
  return options.some((option) => option === value);
}

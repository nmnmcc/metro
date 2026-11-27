/** Joins truthy class names. */
export function classes(...values: readonly (string | false | null | undefined)[]): string {
  return values.filter(Boolean).join(" ");
}

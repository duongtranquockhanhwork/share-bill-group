/** The current day on this device as YYYY-MM-DD. toISOString alone would give yesterday before 7 am in Vietnam. */
export function today(): string {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

/** A moment as YYYY-MM-DD on this device. toISOString alone would give yesterday before 7 am in Vietnam. */
export function localDay(moment: Date): string {
  return new Date(moment.getTime() - moment.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function today(): string {
  return localDay(new Date())
}

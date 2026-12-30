/**
 * "Lẩu gà lá é" → "Lau ga la e". Unicode can split most marks from their letter, but đ is a letter
 * of its own, so it is replaced by hand.
 */
export function withoutMarks(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
}

/** Two names with the same key would look the same in a list: "an" and "An", but not "Án". */
export function nameKey(name: string): string {
  return name.trim().normalize('NFC').toLocaleLowerCase('vi')
}

/**
 * Whether a search finds a text. "lau" finds "Lẩu", for people who type without marks. Someone who does type them
 * means them: "vé" (ticket) finds "Vé xe" but not "mang về" (bring home).
 */
export function finds(query: string, text: string): boolean {
  const key = (value: string) => value.normalize('NFC').toLocaleLowerCase('vi')
  const wanted = key(query.trim())
  return wanted === withoutMarks(wanted) ? key(withoutMarks(text)).includes(wanted) : key(text).includes(wanted)
}

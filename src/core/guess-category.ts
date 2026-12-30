import type { Category } from './model.ts'
import { withoutMarks } from './text.ts'

/** Checked from top to bottom, so "vé xe" is found under transport before "vé" is found under tickets. */
const WORDS: [Category, string][] = [
  ['drinks', 'cà phê|cafe|coffee|trà|trà sữa|sinh tố|nước|bia|rượu|cocktail|beer|drinks|bar|pub'],
  ['transport', 'xe|taxi|grab|xăng|máy bay|tàu|phà|cầu đường|bus|train|flight|fuel|petrol'],
  ['stay', 'khách sạn|homestay|resort|villa|phòng|nhà nghỉ|airbnb|hotel|hostel|room'],
  ['shopping', 'quà|mua|siêu thị|chợ|đặc sản|mứt|gift|gifts|shopping|market|groceries'],
  ['food', 'ăn|cơm|phở|bún|mì|lẩu|nướng|bbq|bánh|hải sản|buffet|pizza|lunch|dinner|breakfast|food'],
  ['tickets', 'vé|tham quan|vui chơi|karaoke|phim|công viên|bảo tàng|ticket|tickets|movie|museum'],
]

const whole = (words: string) => new RegExp(`(?<!\\p{L})(${words})(?!\\p{L})`, 'u')
const marked = WORDS.map(([category, words]) => [category, whole(words)] as const)
const plain = WORDS.map(([category, words]) => [category, whole(withoutMarks(words))] as const)

/**
 * Picks a likely category from what was typed, or null when no word is known.
 * Marks matter: "vé" is a ticket and "về" means going home. They are only ignored for people who
 * type without any marks at all.
 */
export function guessCategory(title: string): Category | null {
  const text = title.normalize('NFC').toLowerCase()
  const rules = text === withoutMarks(text) ? plain : marked
  return rules.find(([, words]) => words.test(text))?.[0] ?? null
}

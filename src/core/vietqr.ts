import { isAmount } from './money.ts'

/**
 * Builds the text inside a VietQR code for a transfer to a bank account, following NAPAS
 * "Quy định về định dạng mã VietQR" version 1.0 (09/2021), which is a profile of EMVCo QR codes.
 *
 * The text is a list of fields. Each field is a two-digit id, a two-digit length and a value,
 * and some values are themselves lists of fields.
 */
export interface Transfer247 {
  bankBin: string
  accountNo: string
  amount: number
  message: string
}

const NAPAS_GUID = 'A000000727'
const TO_ACCOUNT = 'QRIBFTTA'
export const MAX_MESSAGE = 25

export function vietQr({ bankBin, accountNo, amount, message }: Transfer247): string {
  if (!/^\d{6}$/.test(bankBin)) throw new Error('A bank BIN has 6 digits')
  if (!isAccountNo(accountNo)) throw new Error('An account number has up to 19 letters or digits')
  if (!isAmount(amount)) throw new Error('The amount must be a positive whole number')
  const purpose = transferMessage(message)

  const beneficiary = field('00', bankBin) + field('01', accountNo)
  const body =
    field('00', '01') + // format version
    field('01', '12') + // used once: it carries an amount
    field('38', field('00', NAPAS_GUID) + field('01', beneficiary) + field('02', TO_ACCOUNT)) +
    field('53', '704') + // VND in ISO 4217
    field('54', String(amount)) +
    field('58', 'VN') +
    (purpose ? field('62', field('08', purpose)) : '') +
    '6304' // the checksum covers its own id and length
  return body + crc16(body)
}

export function isAccountNo(text: string): boolean {
  return /^[A-Za-z0-9]{1,19}$/.test(text)
}

/** Banks accept only plain ASCII in the transfer message, and the format allows 25 characters. */
export function transferMessage(text: string): string {
  const plain = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
  if (plain.length <= MAX_MESSAGE) return plain
  // Drop a word that would be cut in half, unless it is the only one.
  const cut = plain.slice(0, MAX_MESSAGE + 1)
  return cut.includes(' ') ? cut.slice(0, cut.lastIndexOf(' ')) : cut.slice(0, MAX_MESSAGE)
}

function field(id: string, value: string): string {
  if (value.length > 99) throw new Error(`Field ${id} is too long`)
  return id + String(value.length).padStart(2, '0') + value
}

/** CRC-16 with polynomial 0x1021 and initial value 0xFFFF, as four uppercase hex digits. */
export function crc16(text: string): string {
  let crc = 0xffff
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

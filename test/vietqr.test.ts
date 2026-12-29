import * as fc from 'fast-check'
import { Banks, QRPay } from 'vietnam-qr-pay'
import { describe, expect, test } from 'vitest'
import { BANKS } from '@/core/banks'
import { MAX_AMOUNT } from '@/core/money'
import { crc16, transferMessage, vietQr } from '@/core/vietqr'

describe('VietQR', () => {
  // Section 6.1 of the NAPAS format document. Its first sample gives the 13-digit account
  // a length of 12. The printed checksum matches the text with that typo, so it is kept as printed.
  test.each([
    ['00020101021138570010A00000072701270006970403011200110123456780208QRIBFTTA53037045802VN6304F4E5'],
    ['00020101021138600010A00000072701300006970403011697040311012345670208QRIBFTTC53037045802VN63044F52'],
    [
      '00020101021238570010A00000072701270006970403011300110123456780208QRIBFTTA530370454061800005802VN62340107NPS68690819thanh toan don hang63042E2E',
    ],
    [
      '00020101021238600010A00000072701300006970403011697040311012345670208QRIBFTTC530370454061800005802VN62340107NPS68690819thanh toan don hang6304A203',
    ],
  ])('computes the checksum printed in the NAPAS document: %s', (sample) => {
    expect(crc16(sample.slice(0, -4))).toBe(sample.slice(-4))
  })

  test('writes the same fields as the NAPAS example for a transfer with an amount', () => {
    const text = vietQr({
      bankBin: '970403',
      accountNo: '0011012345678',
      amount: 180_000,
      message: 'thanh toan don hang',
    })
    // The example also has a bill number (0107NPS6869), which this app does not send.
    expect(text.slice(0, -4)).toBe(
      '00020101021238570010A00000072701270006970403011300110123456780208QRIBFTTA530370454061800005802VN62230819thanh toan don hang6304',
    )
  })

  test('is read back correctly by an independent VietQR library', async () => {
    const account = fc.stringMatching(/^[0-9]{6,19}$/)
    const bank = fc.constantFrom(...BANKS.map(([bin]) => bin))
    const amount = fc.integer({ min: 1, max: MAX_AMOUNT })
    await fc.assert(
      fc.property(bank, account, amount, fc.string(), (bankBin, accountNo, vnd, message) => {
        const read = new QRPay(vietQr({ bankBin, accountNo, amount: vnd, message }))
        expect(read.isValid).toBe(true)
        expect(read.consumer.bankBin).toBe(bankBin)
        expect(read.consumer.bankNumber).toBe(accountNo)
        expect(read.amount).toBe(String(vnd))
        expect(read.additionalData.purpose ?? '').toBe(transferMessage(message))
      }),
    )
  })

  test('turns Vietnamese text into a message banks accept', async () => {
    expect(transferMessage('Đà Lạt: tiền lẩu gà lá é!')).toBe('Da Lat tien lau ga la e')
    expect(transferMessage('Khánh trả tiền chuyến đi Đà Lạt')).toBe('Khanh tra tien chuyen di')
    expect(transferMessage('Hà trả Đà Lạt 3 ngày 2 đêm')).toBe('Ha tra Da Lat 3 ngay 2')
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme' }), (text) => {
        expect(transferMessage(text)).toMatch(/^([A-Za-z0-9]([A-Za-z0-9 ]{0,23}[A-Za-z0-9])?)?$/)
      }),
    )
  })

  test('refuses what the format cannot carry', () => {
    const good = { bankBin: '970436', accountNo: '0123', amount: 1000, message: '' }
    expect(() => vietQr({ ...good, bankBin: '97043' })).toThrow()
    expect(() => vietQr({ ...good, accountNo: '1'.repeat(20) })).toThrow()
    expect(() => vietQr({ ...good, amount: 0.5 })).toThrow()
  })

  test('only lists banks the independent library also marks as working with VietQR', () => {
    const known = new Set(Banks.filter((bank) => bank.vietQRStatus === 1).map((bank) => bank.bin))
    expect(BANKS.filter(([bin]) => !known.has(bin))).toEqual([])
  })
})

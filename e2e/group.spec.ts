import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { QRPay } from 'vietnam-qr-pay'
import { addExpense, createGroup, join, openTab, scan } from './helpers'

test('two people share a trip, settle up by QR and end up square', async ({ page, browser }) => {
  const url = await createGroup(page, 'Đi Vũng Tàu', 'Khánh', 'Minh, Trang')

  // An equal split of an amount that three people cannot share evenly, typed the short way.
  await addExpense(page, '1tr', 'Tiền phòng')
  await expect(page.getByRole('button', { name: /Tiền phòng/ })).toContainText('1.000.000 ₫')
  await expect(page.getByRole('button', { name: /Tiền phòng/ })).toContainText(/Phần bạn 333\.33[34]\s₫/)

  // Minh opens the link on another phone and adds an expense split by parts.
  const phone = await browser.newContext()
  const minh = await join(phone, url, 'Minh')
  await minh.getByRole('button', { name: 'Thêm khoản chi' }).click()
  await minh.getByLabel('Số tiền', { exact: true }).fill('400')
  await minh.getByRole('button', { name: '400.000 ₫', exact: true }).click()
  await minh.getByLabel('Chi cho việc gì').fill('Hải sản')
  await minh.getByText('Theo phần').click()
  await minh.getByRole('button', { name: 'Thêm một phần: Khánh' }).click()
  await expect(minh.getByRole('listitem').filter({ hasText: 'Khánh' }).filter({ hasText: '200.000 ₫' })).toBeVisible()
  await minh.getByRole('button', { name: 'Lưu' }).click()
  await expect(minh.getByRole('dialog')).toHaveCount(0)

  // Khánh's phone shows it without a reload.
  await expect(page.getByRole('button', { name: /Hải sản/ })).toContainText('Phần bạn 200.000 ₫')

  // An exact split, with the rest shared by the people left blank.
  await page.getByRole('button', { name: 'Thêm khoản chi' }).click()
  await page.getByLabel('Số tiền', { exact: true }).fill('100k')
  await page.getByLabel('Chi cho việc gì').fill('Nước mía')
  await page.getByText('Số cụ thể').click()
  await page.getByLabel('Số tiền của Khánh').fill('40k')
  await expect(page.getByText('Còn 60.000 ₫ chưa chia')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  await page.getByRole('button', { name: 'Chia đều phần còn lại' }).click()
  await expect(page.getByText('Đã chia vừa đủ')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu' }).click()

  // Khánh paid 1.100.000 and spent about 573.333, so both others owe Khánh.
  await openTab(page, 'Thanh toán')
  await expect(page.getByText('2 lần chuyển, ít nhất có thể.')).toBeVisible()

  // Khánh has no bank account yet: add a made-up one from the payment sheet.
  await page.getByRole('button', { name: /Mã QR: Trang → Khánh/ }).click()
  await page.getByRole('button', { name: 'Thêm số tài khoản' }).click()
  await page.getByLabel('Ngân hàng').selectOption({ label: 'Vietcombank' })
  await page.getByLabel('Số tài khoản', { exact: true }).fill('0000 0000 01')
  await page.getByRole('button', { name: 'Lưu' }).click()

  // Scan the code from the screen and check it against the amount shown.
  const shown = await page.locator('.pay-amount').innerText()
  const code = new QRPay((await scan(page)) ?? '')
  expect(code.isValid).toBe(true)
  expect(code.consumer).toMatchObject({ bankBin: '970436', bankNumber: '0000000001' })
  expect(code.amount).toBe(shown.replace(/\D/g, ''))
  expect(code.additionalData.purpose).toBe('Trang tra Di Vung Tau')

  // The saved picture must scan too.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Lưu ảnh QR' }).click(),
  ])
  const png = PNG.sync.read(await readFile(await download.path()))
  expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(await scan(page))

  // Mark both transfers as made. Now nobody owes anything, on either phone.
  await page.getByRole('button', { name: 'Đã nhận được' }).click()
  await expect(page.getByText('1 lần chuyển, ít nhất có thể.')).toBeVisible()
  await page.getByRole('button', { name: /Mã QR: Minh → Khánh/ }).click()
  await page.getByRole('button', { name: 'Đã nhận được' }).click()
  await expect(page.getByRole('heading', { name: 'Cả nhóm đã sòng phẳng' })).toBeVisible()
  await expect(minh.getByText('Bạn đã sòng phẳng')).toBeVisible()
  await phone.close()
})

test('deleting an expense can be undone, and the history keeps every step', async ({ page }) => {
  await createGroup(page, 'Ăn trưa', 'An', 'Bình')
  await addExpense(page, '90k', 'Bún chả')

  await page.getByRole('button', { name: /Bún chả/ }).click()
  await page.getByLabel('Số tiền', { exact: true }).fill('110k')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('button', { name: /Bún chả/ })).toContainText('110.000 ₫')

  await page.getByRole('button', { name: /Bún chả/ }).click()
  await page.getByRole('button', { name: 'Xoá' }).click()
  await expect(page.getByText('Chưa có khoản chi nào')).toBeVisible()
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(page.getByRole('button', { name: /Bún chả/ })).toContainText('110.000 ₫')

  await openTab(page, 'Lịch sử')
  const lines = page.locator('.history > li')
  await expect(lines).toHaveCount(5)
  await expect(lines.nth(0)).toContainText('An khôi phục khoản Bún chả')
  await expect(lines.nth(1)).toContainText('An xoá khoản Bún chả')
  await expect(lines.nth(2)).toContainText('Số tiền: 90.000 ₫ → 110.000 ₫')
})

test('an edit based on an old version is refused, not silently merged', async ({ page, browser }) => {
  const url = await createGroup(page, 'Xem phim', 'An', 'Bình')
  await addExpense(page, '200k', 'Vé phim')
  const phone = await browser.newContext()
  const binh = await join(phone, url, 'Bình')

  await page.getByRole('button', { name: /Vé phim/ }).click()
  await binh.getByRole('button', { name: /Vé phim/ }).click()
  await binh.getByLabel('Số tiền', { exact: true }).fill('240k')
  await binh.getByRole('button', { name: 'Lưu' }).click()
  await expect(binh.getByRole('dialog')).toHaveCount(0)

  await page.getByLabel('Chi cho việc gì').fill('Vé phim tối')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Người khác vừa sửa' })).toBeVisible()
  await page.getByRole('button', { name: 'Đóng' }).click()
  await expect(page.getByRole('button', { name: /Vé phim/ })).toContainText('240.000 ₫')
  await phone.close()
})

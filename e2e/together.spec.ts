import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { addExpense, createGroup, join, openTab } from './helpers'

test('someone can look around before picking a name', async ({ page, browser }) => {
  const url = await createGroup(page, 'Đi Huế', 'An', 'Bình')
  await addExpense(page, '80k', 'Bún bò')
  const visitor = await browser.newPage()
  await visitor.goto(url)
  await expect(visitor.getByRole('dialog', { name: 'Bạn là ai trong nhóm này?' })).toBeVisible()
  await visitor.keyboard.press('Escape')
  await expect(visitor.getByText('Bạn đang xem nhóm này')).toBeVisible()

  await visitor.getByRole('button', { name: /Bún bò/ }).click()
  await expect(visitor.getByLabel('Chi cho việc gì')).toBeDisabled()
  await visitor.getByRole('button', { name: 'Đóng' }).click()

  // Not asked again on the next visit, but adding something needs a name.
  await visitor.reload()
  await expect(visitor.getByText('Bạn đang xem nhóm này')).toBeVisible()
  await expect(visitor.getByRole('dialog')).toHaveCount(0)
  await visitor.getByRole('button', { name: 'Thêm khoản chi' }).click()
  await visitor.getByRole('button', { name: 'Tôi chưa có tên trong nhóm' }).click()
  await visitor.getByLabel('Tên của bạn').fill('Chi')
  await visitor.getByRole('button', { name: 'Vào nhóm' }).click()
  await expect(visitor.getByText('3 người')).toBeVisible()
  await visitor.close()
})

test('a sheet asks before throwing away what was typed, and gives the focus back', async ({ page }) => {
  await createGroup(page, 'Đi Huế', 'An', 'Bình')
  const add = page.getByRole('button', { name: 'Thêm khoản chi' })
  await add.click()
  await expect(page.getByLabel('Số tiền', { exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(add).toBeFocused()

  await add.click()
  await page.getByLabel('Chi cho việc gì').fill('Chè')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Nhập tiếp' }).click()
  await expect(page.getByLabel('Chi cho việc gì')).toHaveValue('Chè')
  await page.getByRole('button', { name: 'Đóng' }).click()
  await page.getByRole('button', { name: 'Bỏ', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('part of a debt can be paid, and nobody can record the same transfer twice', async ({ page, browser }) => {
  const url = await createGroup(page, 'Đi Huế', 'An', 'Bình')
  await addExpense(page, '300k', 'Khách sạn')
  const binh = await join(await browser.newContext(), url, 'Bình')
  await openTab(binh, 'Thanh toán')

  await binh.getByRole('button', { name: 'Ghi lần chuyển khác' }).click()
  await binh.getByLabel('Số tiền', { exact: true }).fill('50k')
  await binh.getByRole('button', { name: 'Tiếp tục' }).click()
  await binh.getByRole('button', { name: 'Đã chuyển' }).click()
  await expect(binh.getByRole('listitem').filter({ hasText: 'Mã QR' })).toContainText('100.000 ₫')

  // Both open the last transfer. An confirms first.
  await openTab(page, 'Thanh toán')
  await expect(page.getByRole('listitem').filter({ hasText: 'Mã QR' })).toContainText('100.000 ₫')
  await page.getByRole('button', { name: /^Mã QR/ }).click()
  await binh.route('**/api/groups/*?revision=*', (route) => route.abort())
  await binh.getByRole('button', { name: /^Mã QR/ }).click()
  await page.getByRole('button', { name: 'Đã nhận được' }).click()
  await expect(page.getByRole('heading', { name: 'Cả nhóm đã sòng phẳng' })).toBeVisible()

  await binh.getByRole('button', { name: 'Đã chuyển' }).click()
  await expect(binh.getByRole('alert').filter({ hasText: 'Có người vừa ghi lần chuyển này' })).toBeVisible()
  await binh.unroute('**/api/groups/*?revision=*')
  await binh.getByRole('button', { name: 'Đóng' }).click()
  await expect(binh.getByRole('heading', { name: 'Cả nhóm đã sòng phẳng' })).toBeVisible()
  await binh.context().close()
})

test('closing the books locks the expenses on every phone', async ({ page, browser }) => {
  const url = await createGroup(page, 'Đi Huế', 'An', 'Bình')
  await addExpense(page, '300k', 'Khách sạn')
  const binh = await join(await browser.newContext(), url, 'Bình')
  await openTab(page, 'Thanh toán')
  await page.getByRole('button', { name: 'Chốt sổ' }).click()

  await expect(binh.getByRole('button', { name: 'Đã chốt sổ' })).toBeVisible()
  await expect(binh.getByRole('button', { name: 'Thêm khoản chi' })).toHaveCount(0)
  await binh.getByRole('button', { name: /Khách sạn/ }).click()
  await expect(binh.getByRole('dialog', { name: 'Khoản chi' }).getByRole('button', { name: 'Lưu' })).toHaveCount(0)
  await binh.getByRole('button', { name: 'Đóng' }).click()

  await binh.getByRole('button', { name: 'Đã chốt sổ' }).click()
  await binh.getByRole('button', { name: 'Mở lại sổ' }).click()
  await expect(page.getByRole('button', { name: 'Thêm khoản chi' })).toBeVisible()
  await binh.context().close()
})

test('a group can be renamed, and people can leave and come back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await createGroup(page, 'Đi Huế', 'An', 'Bình, Chi')
  await page.getByRole('button', { name: 'Đổi tên nhóm' }).click()
  await page.getByRole('textbox', { name: 'Tên nhóm' }).fill('Đi Huế và Hội An')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Đi Huế và Hội An' })).toBeVisible()

  await addExpense(page, '90k', 'Chè')
  await openTab(page, 'Thành viên')
  await page.getByRole('button', { name: /^Chi/ }).click()
  await expect(page.getByText('Chi còn cần trả 30.000 ₫')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xoá khỏi nhóm' })).toBeDisabled()
  await page.getByRole('button', { name: 'Đóng' }).click()

  await openTab(page, 'Thanh toán')
  await page.getByRole('button', { name: /^Mã QR: Chi/ }).click()
  await page.getByRole('button', { name: 'Đã nhận được' }).click()
  await openTab(page, 'Thành viên')
  await page.getByRole('button', { name: /^Chi/ }).click()
  await page.getByRole('button', { name: 'Xoá khỏi nhóm' }).click()
  await expect(page.getByRole('heading', { name: 'Đã rời nhóm' })).toBeVisible()

  // New expenses leave Chi out, the old one still shows the name.
  await page.getByRole('button', { name: 'Thêm khoản chi' }).click()
  await expect(page.getByRole('checkbox', { name: 'Chi' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Đóng' }).click()
  await openTab(page, 'Chi tiêu')
  await page.getByRole('button', { name: /Chè/ }).click()
  await expect(page.getByRole('checkbox', { name: 'Chi' })).toBeChecked()
  await page.getByRole('button', { name: 'Đóng' }).click()

  await openTab(page, 'Thành viên')
  await page.getByRole('button', { name: 'Thêm lại: Chi' }).click()
  await expect(page.getByRole('heading', { name: 'Đã rời nhóm' })).toHaveCount(0)
})

test('a person removed by someone else closes their open sheet, not the page', async ({ page, browser }) => {
  const url = await createGroup(page, 'Đi Huế', 'An', 'Bình, Chi, Dũng')
  const binh = await join(await browser.newContext(), url, 'Bình')
  await openTab(page, 'Thành viên')
  await page.getByRole('button', { name: /^Chi/ }).click()
  await openTab(binh, 'Thành viên')
  await binh.getByRole('button', { name: /^Chi/ }).click()
  await binh.getByRole('button', { name: 'Xoá khỏi nhóm' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Bình/ })).toBeVisible()

  // The same for someone who was just chosen for a transfer.
  await openTab(page, 'Thanh toán')
  await page.getByRole('button', { name: 'Ghi lần chuyển khác' }).click()
  await page.getByLabel('Người nhận').selectOption('Dũng')
  await page.getByLabel('Số tiền', { exact: true }).fill('50k')
  await binh.getByRole('button', { name: /^Dũng/ }).click()
  await binh.getByRole('button', { name: 'Xoá khỏi nhóm' }).click()
  await expect(page.getByLabel('Người nhận')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Tiếp tục' })).toBeDisabled()
  await binh.context().close()
})

test('expenses can be searched and filtered', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Xem thử nhóm mẫu' }).click()
  const rows = page.locator('.row')
  await expect(rows).toHaveCount(8)
  await page.getByRole('searchbox').fill('vé')
  await expect(rows).toHaveCount(2)
  await page.getByRole('searchbox').fill('lau ga')
  await expect(rows).toHaveText([/Lẩu gà lá é/])
  await page.getByRole('searchbox').fill('không có')
  await expect(page.getByText('Không có khoản chi nào khớp')).toBeVisible()
  await page.locator('.found').getByRole('button', { name: 'Bỏ lọc' }).click()

  await page.locator('summary', { hasText: 'Tiền đi đâu' }).click()
  await page.getByRole('button', { name: /^Đi lại/ }).click()
  await expect(page.getByText('2 khoản, tổng 4.200.000 ₫')).toBeVisible()
  await expect(rows).toHaveCount(2)
})

test('the result can be taken to a chat or to Excel', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  // Without a share sheet, as on most computers, the text is copied instead.
  await page.addInitScript(() => Reflect.deleteProperty(Navigator.prototype, 'share'))
  const url = await createGroup(page, 'Đi Huế: 2/9', 'An', 'Bình')
  await addExpense(page, '80k', 'Bún bò')
  await openTab(page, 'Thanh toán')
  await page.getByRole('button', { name: 'Sao chép tổng kết' }).click()
  await expect(page.getByText('Đã sao chép. Dán vào nhóm chat để gửi.')).toBeVisible()
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text).toContain('• Bình → An: 40.000\u00a0₫')
  expect(text).toContain(url)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Tải file Excel' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('Đi Huế  2 9.xlsx')
  const parts = unzipSync(await readFile(await download.path()))
  expect(strFromU8(parts['xl/worksheets/sheet1.xml'] ?? new Uint8Array())).toContain('Bún bò')
})

test('long names fit on the narrowest phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const long = 'Nguyễn Hoàng Thiên Minh Khôi'
  await createGroup(
    page,
    'Kỷ niệm mười năm ngày ra trường ở Phú Quốc',
    long,
    `${long} Hai, Trần Lê Bảo Ngọc Phương Uyên`,
  )
  await addExpense(page, '12tr345', 'Khách sạn ba đêm gần biển có ăn sáng buffet')
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  for (const tab of ['Chi tiêu', 'Thanh toán', 'Thành viên', 'Lịch sử']) {
    await openTab(page, tab)
    expect(await overflow(), tab).toBe(0)
  }
  await openTab(page, 'Thanh toán')
  await page
    .getByRole('button', { name: /^Mã QR/ })
    .first()
    .click()
  expect(await page.getByRole('dialog').evaluate((sheet) => sheet.scrollWidth - sheet.clientWidth)).toBe(0)
})

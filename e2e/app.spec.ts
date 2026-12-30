import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addExpense, createGroup, openTab } from './helpers'

for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no detectable accessibility problems in the ${colorScheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map(({ id, nodes }) => `${where}: ${id} ${nodes[0]?.html}`)).toEqual([])
    }
    await page.goto('/')
    await check('home')
    await page.getByLabel('Tên của bạn').fill('An')
    await page.getByLabel('Những người còn lại').fill('Bình, bình')
    await page.getByLabel('Hoá đơn').fill('100k')
    await expect(page.getByText('Có hai người cùng tên bình')).toBeVisible()
    await check('home, filled in')
    await page.getByRole('button', { name: 'Xem thử nhóm mẫu' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Đà Lạt 3 ngày 2 đêm' })).toBeVisible()
    await check('expenses')
    await page.locator('summary', { hasText: 'Tiền đi đâu' }).click()
    await page.getByRole('button', { name: /^Đi lại/ }).click()
    await check('filtered by category')
    await page.locator('.found').getByRole('button', { name: 'Bỏ lọc' }).click()
    await page.getByRole('button', { name: 'Thêm khoản chi' }).click()
    await check('expense form')
    await page.getByLabel('Chi cho việc gì').fill('Trà sữa')
    await page.getByRole('button', { name: 'Đóng' }).click()
    await check('asking before closing')
    await page.getByRole('button', { name: 'Bỏ', exact: true }).click()
    await openTab(page, 'Thanh toán')
    await check('settle up')
    await page
      .getByRole('button', { name: /^Mã QR/ })
      .first()
      .click()
    await check('payment')
    await page.getByRole('button', { name: 'Chuyển số khác' }).click()
    await check('another transfer')
    await page.getByRole('button', { name: 'Đóng' }).click()
    await openTab(page, 'Thành viên')
    await check('members')
    await page.getByRole('button', { name: /^Bình/ }).click()
    await check('one member')
    await page.getByRole('button', { name: 'Đóng' }).click()
    await openTab(page, 'Lịch sử')
    await check('history')
    await openTab(page, 'Thanh toán')
    await page.getByRole('button', { name: 'Chốt sổ' }).click()
    await openTab(page, 'Chi tiêu')
    await page.getByRole('button', { name: /Nướng BBQ/ }).click()
    await check('expense in closed books')
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Đà Lạt 3 ngày 2 đêm' })).toBeVisible()
    await check('home with groups')
    await page.goto('/g/khong-co-nhom-nay')
    await check('not found')
  })
}

test('language and theme are remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Split group costs down to the last đồng')
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('a group can still be read offline, with the latest changes', async ({ page, context }) => {
  await createGroup(page, 'Leo núi', 'An', 'Bình')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await addExpense(page, '60k', 'Nước suối')
  // The page is stored again shortly after a change.
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await (await caches.match(location.href, { ignoreVary: true }))?.text())?.includes('Nước suối'),
      ),
    )
    .toBe(true)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('button', { name: /Nước suối/ })).toContainText('60.000 ₫')
  await expect(page.getByText('Đang mất kết nối')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Đang mất kết nối')).toHaveCount(0)
})

test('a page that breaks says so and offers a way back', async ({ page }) => {
  await createGroup(page, 'Leo núi', 'An', 'Bình')
  await page.route('**/api/groups/*?revision=*', (route) => route.fulfill({ json: { revision: 99 } }))
  await expect(page.getByRole('heading', { name: 'Trang này vừa gặp lỗi' })).toBeVisible()
  await page.unroute('**/api/groups/*?revision=*')
  await page.getByRole('button', { name: 'Mở lại trang' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Leo núi' })).toBeVisible()
})

test('an unknown link says so', async ({ page }) => {
  const response = await page.goto('/g/khong-co-nhom-nay')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Không tìm thấy nhóm này' })).toBeVisible()
})

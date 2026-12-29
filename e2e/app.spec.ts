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
    await page.getByRole('button', { name: 'Xem thử nhóm mẫu' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Đà Lạt 3 ngày 2 đêm' })).toBeVisible()
    await check('expenses')
    await page.getByRole('button', { name: 'Thêm khoản chi' }).click()
    await check('expense form')
    await page.getByRole('button', { name: 'Đóng' }).click()
    await openTab(page, 'Thanh toán')
    await check('settle up')
    await page
      .getByRole('button', { name: /^Mã QR/ })
      .first()
      .click()
    await check('payment')
    await page.getByRole('button', { name: 'Đóng' }).click()
    await openTab(page, 'Thành viên')
    await check('members')
    await openTab(page, 'Lịch sử')
    await check('history')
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

test('an unknown link says so', async ({ page }) => {
  const response = await page.goto('/g/khong-co-nhom-nay')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Không tìm thấy nhóm này' })).toBeVisible()
})

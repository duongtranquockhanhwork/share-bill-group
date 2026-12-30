import { expect, test } from '@playwright/test'
import { addExpense, createGroup } from './helpers'

test('names are checked before the group is made', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Tên nhóm').fill('Cắm trại')
  await page.getByLabel('Tên của bạn').fill('An')
  const others = page.getByLabel('Những người còn lại')
  await others.fill('Bình, Chi và an')
  await expect(page.locator('.names li')).toHaveCount(4)

  await page.getByRole('button', { name: 'Tạo nhóm' }).click()
  await expect(page.getByText('Có hai người cùng tên an')).toBeVisible()
  await expect(others).toBeFocused()

  await others.fill('Bình, Chi và Ánh')
  await expect(page.getByText('Có hai người cùng tên')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tạo nhóm' }).click()
  await expect(page.getByText('4 người')).toBeVisible()
})

test('one bill can be split without a group', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const quick = page.locator('.quick')
  await quick.getByLabel('Hoá đơn').fill('100k')
  await quick.getByRole('button', { name: 'Bớt một người' }).click()
  await expect(quick).toContainText('33.333 ₫')
  await expect(quick).toContainText('1 người trả thêm 1 ₫ để cộng lại vừa đúng 100.000 ₫.')
  await expect(quick).toContainText('mỗi người góp 34.000 ₫, còn dư 2.000 ₫')

  // The number keypad of a phone has no letters, so these keys add them.
  await quick.getByLabel('Hoá đơn').fill('45')
  await quick.getByRole('button', { name: 'Gõ k' }).click()
  await quick.getByRole('button', { name: 'Gõ x' }).click()
  await expect(quick.getByLabel('Hoá đơn')).toHaveValue('45kx')
  await quick.getByLabel('Hoá đơn').fill('45kx3')
  await expect(quick).toContainText('Chia hết, cộng lại vừa đúng 135.000 ₫.')
})

test('the home page starts with groups that were opened before', async ({ page }) => {
  await createGroup(page, 'Leo núi', 'An', 'Bình')
  await addExpense(page, '60k', 'Nước suối')
  await page.getByRole('link', { name: 'Sòng Phẳng' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nhóm đã mở trên máy này')
  await expect(page.locator('.home-known li')).toContainText('Bạn được nhận lại 30.000 ₫')

  // The link is the only key to a group, so taking it off the list by mistake must not lose it.
  await page.getByRole('button', { name: 'Bỏ Leo núi khỏi danh sách' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chia tiền nhóm, không lệch một đồng')
  await page.getByRole('button', { name: 'Hoàn tác' }).click()
  await page.getByRole('link', { name: 'Leo núi' }).click()
  await expect(page.getByText('Bạn được nhận lại')).toBeVisible()
})

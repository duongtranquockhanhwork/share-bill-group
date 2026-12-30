import { type BrowserContext, expect, type Page } from '@playwright/test'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'

export async function createGroup(page: Page, name: string, me: string, others: string): Promise<string> {
  await page.goto('/')
  await page.getByLabel('Tên nhóm').fill(name)
  await page.getByLabel('Tên của bạn').fill(me)
  await page.getByLabel('Những người còn lại').fill(others)
  await page.getByRole('button', { name: 'Tạo nhóm' }).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  return page.url().split('#')[0] ?? ''
}

/** Opens the link as a different person with an empty browser. */
export async function join(context: BrowserContext, url: string, name: string): Promise<Page> {
  const page = await context.newPage()
  await page.goto(url)
  await page
    .getByRole('dialog', { name: 'Bạn là ai trong nhóm này?' })
    .getByRole('button', { name, exact: true })
    .click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  return page
}

export async function addExpense(page: Page, amount: string, title: string): Promise<void> {
  await page.getByRole('button', { name: 'Thêm khoản chi' }).click()
  await page.getByLabel('Số tiền', { exact: true }).fill(amount)
  await page.getByLabel('Chi cho việc gì').fill(title)
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

export async function openTab(page: Page, name: string): Promise<void> {
  await page.getByRole('tab', { name }).click()
}

/** Reads the code from a picture of the screen, the way a banking app would. */
export async function scan(page: Page): Promise<string | undefined> {
  const png = PNG.sync.read(await page.locator('svg.qr').screenshot())
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data
}

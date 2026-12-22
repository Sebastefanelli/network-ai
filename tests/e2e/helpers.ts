import { expect, type Page } from '@playwright/test'
export async function branch(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: /^Sucursal con respaldo/ }).click()
  await expect(page.getByRole('heading', { name: 'Sucursal con respaldo' })).toBeVisible()
}
export async function switchWire(page: Page, id = 'ab') {
  await page.getByRole('button', { name: 'Cortar enlace', exact: true }).press('Enter')
  await page.getByLabel('Elegir enlace', { exact: true }).selectOption(id)
}

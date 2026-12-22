import { test, expect, type Page } from '@playwright/test'

const panel = (page: Page) => page.getByRole('region', { name: 'Pronóstico de saturación' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function openPeak(page: Page) {
  await page.goto('./')
  page.once('dialog', (d) => d.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('peak')
  await expect(page.getByRole('heading', { name: 'Hora pico' })).toBeVisible()
  await expect(panel(page)).toContainText('Reuniendo historial')
  await page.getByLabel('Velocidad').selectOption('5')
  await button(page, 'Reproducir').click()
  await expect
    .poll(async () => parseInt((await page.getByLabel('Tiempo lógico').textContent())!), {
      timeout: 7000,
    })
    .toBeGreaterThanOrEqual(20)
  await button(page, 'Pausar').click()
}
test('N-08 pronostica, registra y contrasta la saturación en Hora pico', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await openPeak(page)
  const region = panel(page)
  await expect(region.getByLabel('Método de pronóstico')).toHaveValue('logistic')
  await expect(region.locator('.outlook h3')).toContainText('%')
  await expect(region).toContainText('Próximos 10 s')
  await page.screenshot({ path: test.info().outputPath('peak.png') })
  await region.getByText(/Registro de pronósticos/).click()
  const row = (t: number) =>
    region.getByRole('row').filter({ has: page.getByRole('cell', { name: t + ' s', exact: true }) })
  const original = await row(19).getByRole('cell').nth(1).textContent()
  const warned = (await row(20).getByRole('cell').nth(1).textContent())!.startsWith('Alerta')
  await expect(row(19)).toContainText('Pendiente')
  await button(page, 'Reproducir').click()
  await expect
    .poll(async () => parseInt((await page.getByLabel('Tiempo lógico').textContent())!), {
      timeout: 4500,
    })
    .toBeGreaterThanOrEqual(30)
  await button(page, 'Pausar').click()
  await expect(row(20)).toContainText(warned ? 'Cumplida' : 'Fallida')
  await expect(row(19).getByRole('cell').nth(1)).toHaveText(original!)
  await expect(row(19).getByRole('cell').nth(2)).toHaveText('No')
  await expect(row(20).getByRole('cell').nth(2)).toHaveText('Sí')
  await region.getByLabel('Método de pronóstico').selectOption('reference')
  await expect(row(19)).toContainText('Cumplida')
  await expect(row(20)).toContainText('Cumplida')
  await region.getByLabel('Dirección del pronóstico').selectOption({ index: 1 })
  await expect(region).toContainText('0 % de carga')
  await region.getByText('Resultados en datos sintéticos').click()
  await expect(region).toContainText('Sin saturación al pronosticar')
  await expect(region).toContainText('145')
  await expect(region).toContainText('3,11 %')
  await region.getByText(/Registro de pronósticos/).click()
  await region.getByText('Resultados en datos sintéticos').scrollIntoViewIfNeeded()
  await page.screenshot({ path: test.info().outputPath('report.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(errors).toEqual([])
})
for (const mode of ['ausente', 'incompatible']) {
  test('N-08 referencia con modelo ' + mode, async ({ page }) => {
    await page.route('**/ml/model.json', (route) =>
      route.fulfill(mode === 'ausente' ? { status: 404 } : { json: { version: 99 } }),
    )
    await openPeak(page)
    await expect(panel(page)).toContainText('Referencia por umbral')
    await expect(panel(page).locator('.outlook h3')).toHaveText('Alerta de saturación')
    await expect(page.getByRole('complementary')).toContainText('10 ms')
    await page.getByRole('button', { name: /^Inspeccionar enlace ad ·/ }).click()
    await button(page, 'Cortar enlace ad').click()
    await expect(panel(page)).toContainText('Fuera de servicio')
    await button(page, 'Reproducir').click()
    await expect(panel(page)).toContainText('No evaluable', { timeout: 5000 })
    await button(page, 'Reiniciar').click()
    await expect(panel(page)).toContainText('Registro de pronósticos (0)')
  })
}

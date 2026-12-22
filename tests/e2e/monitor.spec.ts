import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
test('oficina, riesgo, saturación y solución comprobada', async ({ page }) => {
  await page.goto('./')
  page.once('dialog', (d) => d.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('office')
  await expect(page.locator('.device')).toHaveCount(8)
  await expect(page.locator('.wire-label')).toHaveCount(8)
  await button(page, 'Probar IA').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s', { timeout: 10000 })
  const monitor = page.locator('#monitor')
  await expect(monitor).toContainText('Router principal → Switch A')
  await expect(monitor).toContainText('95 de 100 Mbps')
  await expect(monitor.locator('.live-forecast')).toContainText('95 % de carga')
  await expect(monitor.locator('.probability')).toContainText('48,88 %')
  await monitor.locator('summary').click()
  await expect(monitor.getByText(/Alerta desde 35,24 %/)).toBeVisible()
  await monitor.locator('summary').click()
  const map = page.locator('.grid')
  await map.screenshot({ path: test.info().outputPath('oficina.png') })
  const overlap = await page.locator('.diagram').evaluate((diagram) => {
    const frame = diagram.getBoundingClientRect()
    const labels = Array.from(diagram.querySelectorAll('.wire-label'), (el) =>
      el.getBoundingClientRect(),
    )
    return Array.from(diagram.querySelectorAll('.device span'))
      .filter((el) => {
        const box = el.getBoundingClientRect()
        return (
          box.bottom > frame.bottom ||
          box.right > frame.right ||
          box.left < frame.left ||
          labels.some(
            (l) =>
              l.left < box.right && l.right > box.left && l.top < box.bottom && l.bottom > box.top,
          )
        )
      })
      .map((el) => el.textContent)
  })
  expect(overlap).toEqual([])
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect.soft(audit.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([])
  await expect(page.locator('.wire-label.risk')).toContainText('49 %')
  await page.locator('.wire-label.risk').click()
  await expect(page.getByRole('dialog')).toContainText('47,5 %')
  await expect(page.getByRole('dialog')).toContainText('Usuarios → Servidor web · 75 Mbps')
  await page.keyboard.press('Escape')
  await button(page, 'Comprobar en 10 s').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('30 s', { timeout: 8000 })
  await expect(page.locator('.wire-label.over')).toContainText('120 %')
  await button(page, 'Comparar mejora').click()
  await expect(page.getByRole('dialog')).toContainText('+20 Mbps')
  await button(page, 'Aplicar').click()
  await expect(page.getByRole('complementary')).toContainText('175 / 175 Mbps')
  await expect(page.locator('.wire-label.over')).toHaveCount(0)
  await button(page, 'Deshacer').click()
  await expect(page.locator('.wire-label.over')).toHaveCount(1)
})
test('red propia creada en pantalla, pico de prueba y prevención', async ({ page }) => {
  await page.goto('./')
  page.on('dialog', (d) => d.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('empty')
  for (const name of ['Cliente', 'Servidor']) {
    await button(page, 'Agregar ' + name).click()
    await button(page, 'Configurar').click()
    await button(page, 'Agregar equipo').click()
  }
  await button(page, 'Conectar').click()
  await page.getByLabel('Capacidad (Mbps)').fill('100')
  await button(page, 'Agregar enlace').click()
  await button(page, 'Probar IA').click()
  await page.getByRole('button', { name: /Usar pico/ }).click()
  await button(page, 'Agregar demanda').click()
  await button(page, 'Probar IA').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s', { timeout: 10000 })
  await page.locator('.wire-label.risk').click()
  await button(page, 'Aplicar 200 Mbps').click()
  await button(page, 'Probar IA').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('40 s', { timeout: 10000 })
  await expect(page.getByRole('complementary')).toContainText('120 / 120 Mbps')
  await expect(page.locator('.wire-label.risk')).toHaveCount(0)
})

test('dos redes guiadas al 81 % distinguen crecimiento y carga estable', async ({ page }) => {
  await page.goto('./')
  page.on('dialog', (d) => d.accept())
  await expect(page.locator('.examples button')).toHaveCount(7)
  await page.getByRole('button', { name: /^Estudio audiovisual/ }).click()
  for (const rising of [true, false]) {
    if (!rising) await page.getByLabel('Escenario', { exact: true }).selectOption('lan')
    await expect(page.locator('h1')).toHaveText(rising ? 'Estudio audiovisual' : 'Biblioteca IPv4')
    await button(page, 'Probar IA').click()
    await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s', { timeout: 10000 })
    await expect(page.locator('.live-forecast')).toContainText('81 % de carga')
    await expect(page.locator('.probability')).toContainText(
      rising ? 'Alerta activa' : 'Por debajo del umbral',
    )
    await expect(page.locator('.probability')).toContainText(rising ? '90,35 %' : '5,02 %')
    const preview = page.locator('#monitor .try-prevention')
    await expect(preview).toHaveCount(rising ? 1 : 0)
    if (rising) {
      await preview.click()
      await expect(page.locator('.inspector .finding')).toContainText('Switch → Archivo')
      await expect(page.locator('.peak-load strong')).toHaveText(['101 %', '50,5 %'])
      await page.keyboard.press('Escape')
    }
    await page.locator('.schedule summary').click()
    await expect(page.locator('.schedule')).toContainText(
      rising ? 'Saturación a los 30 s' : 'Sin saturación',
    )
    await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s')
    await button(page, 'Comprobar en 10 s').click()
    await expect(page.locator('.trial-note')).toContainText('El pronóstico acertó', {
      timeout: 8000,
    })
    await expect(page.locator('.trial-note')).toContainText(
      rising ? '10 s de anticipación' : 'No se saturó',
    )
  }
})

test('probar una solución preventiva, ajustar capacidad, aplicar y deshacer sin avanzar el reloj', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: /^Red de oficina/ }).click()
  await button(page, 'Probar IA').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s', { timeout: 10000 })
  await expect(page.getByTestId('rf__edge-ra').locator('.risk-halo')).toHaveCount(1)
  await page.getByRole('button', { name: /^Probar solución/ }).click()
  const dialog = page.getByRole('dialog')
  const comparison = dialog.locator('.prevention')
  await expect(comparison).toContainText('Se evitaría la saturación')
  await expect(comparison).toContainText('25 s')
  await expect(comparison).toContainText('20 Mbps más')
  await expect(comparison.locator('.peak-load strong')).toHaveText(['120 %', '60 %'])
  await dialog.screenshot({ path: test.info().outputPath('prevencion.png') })
  await comparison.getByText('Ver cada segundo').click()
  const rows = comparison.getByRole('table').locator('tbody tr')
  await expect(rows).toHaveCount(10)
  await expect(rows.nth(4).locator('td')).toHaveText(['25 s', '120 %', '60 %'])
  await comparison.getByText('Ver cada segundo').click()
  await comparison.getByText('Probar otra capacidad').click()
  await comparison.getByLabel('Capacidad (Mbps)').fill('120')
  await expect(button(page, 'Aplicar 200 Mbps')).toBeDisabled()
  await button(page, 'Probar').click()
  await expect(comparison).toContainText('La ampliación no alcanza')
  await expect(comparison.getByRole('button', { name: /Aplicar/ })).toHaveCount(0)
  await comparison.getByLabel('Capacidad (Mbps)').fill('150')
  await button(page, 'Probar').click()
  await expect(comparison.locator('.peak-load strong')).toHaveText(['120 %', '80 %'])
  const audit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(audit.violations.map((v) => v.id)).toEqual([])
  await button(page, 'Aplicar 150 Mbps').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s')
  await expect(page.locator('.wire-label.risk')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Inspeccionar enlace ra ·/ })).toContainText('150')
  await button(page, 'Deshacer').click()
  await expect(page.locator('.wire-label.risk')).toHaveCount(1)
  await page.locator('.wire-label.risk').click()
  await expect(comparison).toContainText('Se evitaría la saturación')
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s')
})

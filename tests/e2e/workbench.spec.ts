import { branch } from './helpers'
import { expect, test } from '@playwright/test'

test('colocar equipos, tender un cable y deshacer', async ({ page, isMobile }) => {
  await page.goto('./')
  page.on('dialog', (d) => d.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('empty')
  await expect(page.locator('.device')).toHaveCount(0)
  const pane = page.locator('.react-flow__pane')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Agregar Router').click()
  await page.keyboard.press('Escape')
  await expect(button('Agregar Router')).toHaveAttribute('aria-pressed', 'false')
  await button('Agregar Cliente').click()
  const position = { x: 60, y: 85 }
  if (isMobile) await pane.tap({ position })
  else await pane.click({ position })
  await expect(page.locator('.device')).toHaveCount(1)
  if (isMobile) {
    await button('Agregar Servidor').tap()
    await pane.tap({ position: { x: 280, y: 165 } })
  } else await button('Agregar Servidor').dragTo(pane, { targetPosition: { x: 480, y: 180 } })
  await expect(page.locator('.device')).toHaveCount(2)
  await button('Cable').click()
  await page.locator('.device.server').click()
  await page.locator('.device.client').click()
  await expect(page.getByRole('combobox', { name: 'Origen', exact: true })).toHaveValue('n2')
  await expect(page.getByRole('combobox', { name: 'Destino', exact: true })).toHaveValue('n1')
  await button('Agregar enlace').click()
  await expect(page.locator('.wire-label')).toHaveCount(1)
  await button('Deshacer').click()
  await expect(page.locator('.wire-label')).toHaveCount(0)
})

test('el pronóstico se comprueba en Hora pico solo cuando se elige ese escenario', async ({
  page,
}) => {
  await branch(page)
  await page.getByRole('link', { name: 'Ver pronóstico de mi red' }).click()
  const forecast = page.getByRole('region', { name: 'Pronóstico de saturación' })
  await expect(forecast).toBeFocused()
  await expect(forecast).toContainText('La IA usa')
  page.once('dialog', (d) => d.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('peak')
  await page.getByRole('button', { name: /Probar IA/ }).click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s', { timeout: 10000 })
  await page.getByRole('button', { name: 'Comprobar en 10 s' }).click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('30 s', { timeout: 12000 })
  await expect(page.getByRole('button', { name: 'Reproducir', exact: true })).toBeVisible()
  await expect(forecast).toContainText('El pronóstico acertó')
  await expect(forecast).toContainText('81,19 %')
  await expect(page.locator('.trial-note')).toContainText('10 s de anticipación')
  await page.getByLabel('Método de pronóstico').selectOption('reference')
  await expect(forecast).toContainText('El pronóstico acertó')
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('heading', { name: 'Sucursal con respaldo' })).toBeVisible()
})
test('inicio vacío, funciones y restauración de una sesión de prueba propia', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByText('Armá tu red desde cero')).toBeVisible()
  await expect(page.locator('.device')).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('inicio.png') })
  await page.getByRole('button', { name: 'Funciones' }).click()
  await expect(page.getByRole('dialog')).toContainText('regresión logística')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /^Sucursal con respaldo/ }).click()
  await page.getByRole('button', { name: 'Cortar enlace', exact: true }).click()
  await page.getByRole('button', { name: /Inspeccionar enlace cd/ }).click()
  await expect(page.locator('[data-testid="rf__edge-cd"] .broken')).toHaveCount(1)
  await page.getByRole('button', { name: 'Probar IA' }).click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s', { timeout: 10000 })
  await expect(page.getByRole('heading', { name: 'Sucursal con respaldo' })).toBeVisible()
  await expect(page.locator('.probability')).toContainText('Sucursal → Principal')
  await expect(page.getByRole('status')).toHaveText('Guardado local')
  await page.reload()
  await expect(page.locator('.wire.broken')).toHaveCount(1)
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('20 s')
})
test('la IA conserva la red importada, el tiempo y la dirección del pronóstico', async ({
  page,
}) => {
  await page.goto('./')
  const network = {
    schemaVersion: 1,
    id: 'propia',
    name: 'Aula 4',
    seed: 7,
    nodes: [
      { id: 'x', name: 'Alumnos', kind: 'client', x: 20, y: 50, up: true },
      { id: 'y', name: 'Biblioteca', kind: 'server', x: 420, y: 50, up: true },
    ],
    links: [{ id: 'wifi', a: 'y', b: 'x', capacityMbps: 100, delayMs: 4, up: true }],
    flows: [
      {
        id: 'f',
        from: 'x',
        to: 'y',
        profile: [
          { t: 0, mbps: 60 },
          { t: 15, mbps: 95 },
          { t: 25, mbps: 120 },
        ],
      },
    ],
    events: [],
  }
  await page.getByLabel('Archivo JSON').setInputFiles({
    name: 'aula.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(network)),
  })
  await page.getByRole('button', { name: 'Avanzar un segundo' }).click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('1 s')
  await page.getByRole('button', { name: 'Probar IA' }).click()
  await expect(page.locator('.probability')).toContainText('Alumnos → Biblioteca', {
    timeout: 9000,
  })
  await page.getByRole('button', { name: 'Comprobar en 10 s' }).click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('30 s', { timeout: 7000 })
  await expect(page.locator('.trial-note')).toContainText('El pronóstico acertó')
  await expect(page.locator('.trial-note')).toContainText('5 s de anticipación')
  await expect(page.getByRole('heading', { name: 'Aula 4' })).toBeVisible()
  await expect(page.locator('.wire-label.over')).toContainText('120 %')
})

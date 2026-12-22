import { branch, switchWire } from './helpers'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import example from '../../src/scenarios/branch-backup.json' with { type: 'json' }

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function exported(page: Page) {
  const download = page.waitForEvent('download')
  await button(page, 'Exportar').click()
  return JSON.parse(await readFile(await (await download).path(), 'utf8'))
}
async function capture(page: Page, file: string) {
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  expect(
    await dialog.evaluate(
      (d) =>
        d.scrollWidth <= d.clientWidth &&
        [...d.querySelectorAll('.report,.choices')].every((e) => e.scrollWidth <= e.clientWidth),
    ),
  ).toBe(true)
  await page.screenshot({ path: test.info().outputPath(file) })
}
test.beforeEach(async ({ page }) => {
  await branch(page)
})
test('N-03 previsualiza ac, cancela, aplica, deshace y repara ab', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  const summary = page.getByRole('complementary')
  await button(page, 'Avanzar un segundo').click()
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('1 s')
  await switchWire(page)
  const before = await exported(page)
  await button(page, 'Comparar mejora').press('Enter')
  await expect(dialog.getByRole('button', { name: /2. Ampliar ac/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(dialog).toContainText('Empate en entrega')
  await expect(dialog.getByRole('row', { name: 'Entrega 50 Mbps 80 Mbps' })).toBeVisible()
  await expect(dialog).toContainText('ab seguirá caído')
  await capture(page, 'comparacion.png')
  await page.keyboard.press('Escape')
  await expect(summary).toContainText('50 / 80 Mbps')
  expect(await exported(page)).toEqual(before)
  await button(page, 'Comparar mejora').click()
  await button(page, 'Aplicar').click()
  await expect(summary).toContainText('80 / 80 Mbps')
  await expect(summary).toContainText('24 ms')
  const after = await exported(page)
  expect(after.events).toEqual([
    ...before.events,
    { kind: 'capacity', id: 'ac', t: 1, capacityMbps: 100 },
  ])
  expect(after.links).toEqual(before.links)
  await button(page, 'Deshacer').click()
  await expect(summary).toContainText('50 / 80 Mbps')
  expect(await exported(page)).toEqual(before)
  await button(page, 'Comparar mejora').click()
  await dialog.getByRole('button', { name: /1. Reparar ab/ }).click()
  await expect(dialog.getByRole('row', { name: 'Retardo medio 24 ms 10 ms' })).toBeVisible()
  await button(page, 'Aplicar').click()
  await expect(summary).toContainText('10 ms')
  await expect(summary).toContainText('80 / 80 Mbps')
  await expect(page.getByRole('status')).toHaveText('Guardado local')
  await page.reload()
  await expect(summary).toContainText('10 ms')
  await expect(page.getByLabel('Tiempo lógico')).toHaveText('1 s')
})
test('N-09 identifica aislamiento, distingue reducción y conserva la sesión', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  await button(page, 'Analizar red').click()
  await button(page, 'Fallas').click()
  await expect(dialog.locator('.failure-list>div').filter({ hasText: 'Enlace ab' })).toContainText(
    'Reducción · 30 Mbps',
  )
  await button(page, 'Cerrar').click()
  await switchWire(page)
  const before = await exported(page)
  await button(page, 'Comparar mejora').click()
  await button(page, 'Fallas').click()
  const ac = dialog.locator('.failure-list>div').filter({ hasText: 'Enlace ac' })
  await expect(ac).toContainText('Aislamiento · 80 Mbps')
  await expect(ac).toContainText('f1 (80 Mbps)')
  await expect(dialog).toContainText('5 de 7')
  await expect(button(page, 'Aplicar')).toHaveCount(0)
  await capture(page, 'fallas.png')
  await button(page, 'Cerrar').click()
  expect(await exported(page)).toEqual(before)
  await expect(page.getByRole('complementary')).toContainText('50 / 80 Mbps')
})
test('rutas alternativas únicas y efectos adversos sin aplicar cambios de política', async ({
  page,
}) => {
  await button(page, 'Reproducir').click()
  await button(page, 'Analizar red').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.locator('.path-result')).toHaveCount(1)
  await expect(dialog).toContainText('Sucursal → Respaldo → Centro de datos')
  await expect(dialog).toContainText('50 Mbps · 24 ms')
  await expect(dialog).toContainText('Efecto adverso')
  await expect(button(page, 'Aplicar')).toHaveCount(0)
  await button(page, 'Mejoras').click()
  await expect(dialog).toContainText('La red cubre toda la demanda')
  await button(page, 'Cerrar').click()
  await expect(button(page, 'Reproducir')).toBeVisible()
  await switchWire(page)
  await button(page, 'Comparar mejora').click()
  await button(page, 'Rutas alternativas').click()
  await expect(dialog).toContainText('el flujo queda sin conexión')
})
test('una reparación puede perjudicar a otro flujo', async ({ page }) => {
  const network = {
    ...example,
    events: [{ kind: 'linkState', id: 'ab', up: false, t: 0 }],
    flows: [...example.flows, { id: 'f2', from: 'b', to: 'd', profile: [{ t: 0, mbps: 40 }] }],
  }
  await page.getByLabel('Archivo JSON').setInputFiles({
    name: 'red.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(network)),
  })
  await button(page, 'Comparar mejora').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /Reparar ab/ }).click()
  await expect(dialog.locator('.harm')).toContainText('f2 · -6,67 Mbps')
  await expect(dialog).toContainText('+10 Mbps en total')
  await button(page, 'Rutas alternativas').click()
  await dialog.getByRole('combobox').selectOption('f2')
  await expect(dialog).toContainText('Principal → Centro de datos')
  await button(page, 'Cerrar').click()
  expect(await exported(page)).toEqual(network)
})
test('sin demandas ni enlaces, el análisis es informativo', async ({ page }) => {
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('empty')
  await page.once('dialog', (d) => d.accept())
  await button(page, 'Agregar Cliente').click()
  await button(page, 'Configurar').click()
  await button(page, 'Agregar equipo').click()
  await button(page, 'Analizar fallas').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Puntos únicos de falla')
  await button(page, 'Rutas alternativas').click()
  await expect(dialog).toContainText('Agregá una demanda')
  await button(page, 'Mejoras').click()
  await expect(dialog).toContainText('La red cubre toda la demanda')
  await expect(button(page, 'Aplicar')).toHaveCount(0)
})

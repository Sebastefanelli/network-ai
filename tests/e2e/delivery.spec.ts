import { expect, test } from '@playwright/test'
import { readdirSync, readFileSync } from 'node:fs'
import { relative, join } from 'node:path'

test('Pages contiene solo el sitio estático y las rutas usan la base publicada', async ({
  request,
  baseURL,
}) => {
  const base = new URL(baseURL!)
  const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter(
    (entry) => !entry.isDirectory(),
  )
  const paths = files.map((file) =>
    relative('dist', join(file.parentPath, file.name)).split('\\').join('/'),
  )
  expect(files.some((file) => file.isSymbolicLink())).toBe(false)
  expect(paths).toEqual(expect.arrayContaining(['index.html', 'ml/model.json', 'ml/metrics.json']))
  const release = /^(index\.html|assets\/[\w.-]+\.(css|js)|ml\/(metrics|model)\.json)$/
  expect(paths.filter((path) => !release.test(path))).toEqual([])
  for (const path of paths) {
    const response = await request.get(new URL(path, base).href)
    expect(response.status(), path).toBe(200)
    expect((await response.body()).equals(readFileSync(join('dist', path))), path).toBe(true)
  }
  const absent = await request.get(new URL('ml/data/train.jsonl', base).href)
  expect(absent.status()).toBe(404)
})

test('N-10 recarga todos los escenarios y ejecuta ambos workers sin salir de la subruta', async ({
  page,
  context,
  baseURL,
}) => {
  const issues: string[] = []
  const workers: string[] = []
  context.on('request', (r) => {
    if (!r.url().startsWith(baseURL!)) issues.push(r.url())
  })
  context.on('response', (r) => {
    if (r.status() >= 400) issues.push(r.url())
  })
  page.on('pageerror', (err) => issues.push(err.message))
  page.on('worker', (w) => workers.push(w.url()))
  await page.goto('./')
  page.on('dialog', (d) => d.accept())
  for (const [id, name, count] of [
    ['office', 'Red de oficina', 8],
    ['peak', 'Hora pico', 1],
    ['store', 'Tienda · Black Friday', 4],
    ['campus', 'Dos redes con IPv4', 3],
    ['studio', 'Estudio audiovisual', 3],
    ['lan', 'Biblioteca IPv4', 4],
    ['empty', 'Mi red', 0],
    ['demo', 'Sucursal con respaldo', 4],
  ] as const) {
    await page.getByLabel('Escenario', { exact: true }).selectOption(id)
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Guardado local')
    await page.reload()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.locator('.wire-label')).toHaveCount(count)
    if (!count) {
      await expect(page.getByText('Armá tu red desde cero')).toBeVisible()
      continue
    }
    await page.getByRole('button', { name: 'Avanzar un segundo' }).click()
    await expect(page.getByLabel('Tiempo lógico')).toHaveText('1 s')
    if (count) {
      await expect(page.getByLabel('Método de pronóstico')).toBeVisible()
      await page.getByText('Resultados en datos sintéticos').click()
      await expect(page.getByText('Sin saturación al pronosticar')).toBeVisible()
    }
    await page.getByRole('button', { name: 'Analizar fallas' }).click()
    await expect(
      page.getByText(count ? /Puntos únicos de falla/ : /No hay equipos ni enlaces activos/),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  expect(workers.some((url) => url.includes('runtime-'))).toBe(true)
  expect(workers.some((url) => url.includes('analysis-'))).toBe(true)
  expect(workers.filter((url) => !url.startsWith(baseURL!))).toEqual([])
  expect(issues).toEqual([])
})

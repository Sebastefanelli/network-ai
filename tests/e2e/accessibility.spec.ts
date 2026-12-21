import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function audit(page: Page, state: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const violations = results.violations.map((v) => [
    v.id,
    ...v.nodes.slice(0, 3).map((n) => [n.target.join(' '), n.failureSummary]),
  ])
  expect.soft(violations, state).toEqual([])
}

test('accesibilidad del laboratorio, inspector, edición, análisis y pronóstico', async ({
  page,
}) => {
  await page.goto('./')
  await expect(page.locator('.wire-label')).toHaveCount(4)
  await audit(page, 'inicio')
  await button(page, 'Cortar enlace principal').click()
  await audit(page, 'respaldo')
  await button(page, 'Ver cuello de botella').click()
  await audit(page, 'inspector')
  await button(page, 'Editar enlace').click()
  await audit(page, 'editor')
  await page.keyboard.press('Escape')
  await button(page, 'Comparar mejora').click()
  await expect(button(page, 'Aplicar')).toBeVisible()
  await audit(page, 'comparador')
  await page.keyboard.press('Escape')
  page.once('dialog', (d) => d.accept())
  await page.getByLabel('Escenario', { exact: true }).selectOption('peak')
  await page.getByText('Resultados en datos sintéticos').click()
  await expect(page.getByText('Sin saturación al pronosticar')).toBeVisible()
  await audit(page, 'hora pico')
})

test('Tab y Enter permiten saltar al listado, inspeccionar y recuperar el foco', async ({
  page,
}) => {
  await page.goto('./')
  await expect(button(page, 'Equipos')).toBeVisible()
  for (const text of ['Ir al laboratorio', 'Ir al resumen', 'Ir a los enlaces']) {
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: text })
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()
  }
  await page.keyboard.press('Enter')
  await expect(page.locator('#enlaces')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Analizar fallas')).toBeFocused()
  await page.keyboard.press('Tab')
  const row = page.getByRole('button', { name: /^ab.*Sucursal/ })
  await expect(row).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Cerrar')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Editar enlace')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Cortar enlace ab')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(row).toBeFocused()
  await expect(page.getByRole('complementary')).toContainText('50 / 80 Mbps')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  await page.keyboard.press('Enter')
  await button(page, 'Editar enlace').press('Enter')
  await expect(page.getByRole('dialog', { name: 'Enlace', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  await button(page, 'Restaurar enlace principal').press('Enter')
  await expect(page.getByRole('complementary')).toContainText('80 / 80 Mbps')
})
test('el editor permite mover y conectar con el teclado', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Equipos').press('Enter')
  const x = page.getByLabel('Posición X')
  await x.press('ArrowUp')
  await expect(x).toHaveValue('41')
  await x.press('Enter')
  await expect(button(page, 'Equipos')).toBeFocused()
  await expect(page.getByRole('complementary')).toContainText('10 ms')
  await button(page, 'Conectar').press('Enter')
  const target = page.getByLabel('Destino')
  await target.press('End')
  await expect(target).toHaveValue('d')
  page.once('dialog', (d) => d.accept())
  await button(page, 'Agregar enlace').press('Enter')
  await expect(button(page, 'Conectar')).toBeFocused()
  await expect(page.getByRole('complementary')).toContainText('5 ms')
  await button(page, 'Deshacer').press('Enter')
  await expect(page.getByRole('complementary')).toContainText('10 ms')
})

test('N-10 ancho reducido, ampliación y movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('./')
  await expect(page.locator('.wire-label')).toHaveCount(4)
  const fits = async () => {
    const widths = await page.evaluate(() =>
      [
        document.documentElement,
        ...document.querySelectorAll(
          'header,.tools,.controls,.editor,.inspector,.report,.forecast,.legend',
        ),
      ]
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
    )
    expect.soft(widths).toEqual([])
  }
  await page.setViewportSize({ width: 320, height: 760 })
  await fits()
  await button(page, 'Cortar enlace principal').click()
  await fits()
  await button(page, 'Ver cuello de botella').click()
  await expect(page.getByRole('dialog')).toContainText('160 %')
  await fits()
  await page.screenshot({ path: test.info().outputPath('inspector.png') })
  await button(page, 'Editar enlace').click()
  await fits()
  await page.keyboard.press('Escape')
  await button(page, 'Comparar mejora').click()
  await expect(button(page, 'Aplicar')).toBeVisible()
  await fits()
  await page.keyboard.press('Escape')
  await button(page, 'Restaurar enlace principal').click()
  await page.setViewportSize({ width: 720, height: 480 })
  await page.addStyleTag({ content: 'html {zoom: 2}' })
  await fits()
  await button(page, 'Cortar enlace principal').click()
  await button(page, 'Ver cuello de botella').click()
  await fits()
  await page.keyboard.press('Escape')
  await button(page, 'Restaurar enlace principal').click()
  await expect(page.getByRole('complementary')).toContainText('10 ms')
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})
test('la guía pausa el reloj y conserva el foco al cerrar', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Reproducir').click()
  const guide = button(page, 'Guía del laboratorio')
  await guide.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('Usar el teclado')
  await audit(page, 'guía')
  await page.keyboard.press('Escape')
  await expect(guide).toBeFocused()
  await expect(button(page, 'Reproducir')).toBeVisible()
})

test('modo noche persistente y contraste en mapas y diálogos', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  await button(page, 'Activar modo noche').click()
  await page.reload()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
  await audit(page, 'noche')
  await page.screenshot({ path: test.info().outputPath('noche.png') })
  await button(page, 'Cortar enlace principal').click()
  await button(page, 'Ver cuello de botella').click()
  await audit(page, 'inspector')
  await page.keyboard.press('Escape')
  await button(page, 'Activar modo claro').click()
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light')
})

import { expect, test, type Page } from '@playwright/test'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const stream = (page: Page, id: string) =>
  page.locator('[data-testid="rf__edge-' + id + '"] .stream')
const tick = (page: Page) => page.getByLabel('Tiempo lógico')
test('los sobres siguen el cable, cambian de ruta en marcha y respetan la pausa', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('./')
  const main = stream(page, 'ab')
  const backup = stream(page, 'ac')
  await expect(main).toHaveAttribute('data-mbps', '80')
  await expect(backup).toHaveCount(0)
  await button(page, 'Ver tráfico').click()
  const packet = main.locator('.packet rect').first()
  const x = async () => (await packet.boundingBox())!.x
  const start = await x()
  await expect.poll(async () => Math.abs((await x()) - start)).toBeGreaterThan(12)
  await expect
    .poll(() =>
      main.evaluate((el) => {
        const curve = el.parentElement!.querySelector('path.wire') as SVGPathElement
        const rect = el.querySelector('rect')!.getBoundingClientRect()
        const matrix = curve.getScreenCTM()!
        return Math.min(
          ...Array.from({ length: 101 }, (_, i) => {
            const pt = curve
              .getPointAtLength((curve.getTotalLength() * i) / 100)
              .matrixTransform(matrix)
            return Math.hypot(rect.x + rect.width / 2 - pt.x, rect.y + rect.height / 2 - pt.y)
          }),
        )
      }),
    )
    .toBeLessThan(4)
  await page.screenshot({ path: test.info().outputPath('trafico.png') })
  await button(page, 'Cortar enlace principal').click()
  await expect(main).toHaveCount(0)
  await expect(backup).toHaveAttribute('data-mbps', '50')
  await expect(stream(page, 'cd')).toHaveAttribute('data-mbps', '50')
  await expect(page.locator('.route-notice')).toContainText('Sucursal → Respaldo → Centro de datos')
  await expect(page.locator('.live-forecast')).toContainText('tras el cambio de ruta')
  await expect(button(page, 'Pausar tráfico')).toBeVisible()
  await expect(tick(page)).not.toHaveText('0 s')
  await button(page, 'Pausar tráfico').click()
  await expect(backup.locator('.packet').first()).toHaveCSS('animation-play-state', 'paused')
  await page.locator('.grid').screenshot({ path: test.info().outputPath('desvio.png') })
  await button(page, 'Restaurar enlace principal').click()
  await expect(backup).toHaveCount(0)
  await expect(main).toHaveCount(1)
  await expect(page.locator('.map')).toHaveAttribute('data-motion', 'preview')
  await button(page, 'Paquetes').click()
  await expect(packet).toBeHidden()
  await button(page, 'Reiniciar').click()
  await expect(page.locator('.route-notice')).toHaveCount(0)
})
test('el diagnóstico del desvío separa la carga actual del riesgo futuro', async ({ page }) => {
  await page.goto('./')
  await button(page, 'Cortar enlace principal').click()
  await expect(page.locator('#monitor')).toContainText('1/20')
  await button(page, 'Simular mi red · 20 s').click()
  await expect(tick(page)).toHaveText('20 s', { timeout: 10000 })
  await expect(page.locator('.probability')).toContainText('Sucursal → Respaldo')
  await expect(page.locator('.probability')).toContainText('Alerta activa')
  await button(page, 'Restaurar enlace principal').click()
  await expect(page.locator('.probability')).toHaveCount(0)
})

test('el corte desde el inspector reanuda la prueba hasta su límite y muestra el sentido inverso', async ({
  page,
}) => {
  await page.goto('./')
  page.once('dialog', (d) => d.accept())
  await button(page, 'Abrir red de oficina').click()
  await button(page, 'Simular mi red · 20 s').click()
  await expect(stream(page, 'rb').filter({ has: page.locator('.packet') })).toHaveAttribute(
    'data-direction',
    'reverse',
  )
  await page.getByRole('button', { name: /^Inspeccionar enlace ra ·/ }).click()
  await button(page, 'Cortar enlace ra').click()
  await expect(stream(page, 'ab')).toHaveAttribute('data-direction', 'reverse')
  await expect(stream(page, 'ra')).toHaveCount(0)
  await expect(page.locator('.route-pair')).toHaveCount(2)
  await expect(tick(page)).toHaveText('20 s', { timeout: 9000 })
  await expect(button(page, 'Ver tráfico')).toBeVisible()
  await page.getByRole('button', { name: /Restaurar Router principal/ }).click()
  await expect(stream(page, 'ab')).toHaveCount(0)
})

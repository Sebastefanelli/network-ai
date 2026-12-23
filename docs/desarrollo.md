# Pruebas y despliegue

[Volver al proyecto](../README.md) · [Guía de uso](guia.md) · [Entrenamiento y evaluación](../ml/README.md)

## Ejecución local

Usá Node 24 según [.nvmrc](../.nvmrc) y ejecutá estos comandos desde la raíz del proyecto.

```sh
npm ci
npm run dev
```

Abrí [la demo local](http://localhost:5173/network-ai/). En otra terminal, verificá el proyecto y serví la compilación de producción.

```sh
npm run check
npm run test:parity
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

La [vista previa](http://127.0.0.1:4173/network-ai/) requiere un servidor HTTP. Dejá libre el puerto 4173 para que Playwright inicie su propio servidor. El comando check ejecuta ESLint, TypeScript estricto y Vitest.

### Verificación en el navegador

Playwright prueba Chromium a 390 y 1440 px. El [recorrido de la demo](../tests/e2e/demo.spec.ts) comprueba recarga, corte, inspección y recuperación. Las [pruebas de entrega](../tests/e2e/delivery.spec.ts) recargan los siete escenarios y el lienzo vacío, comprueban que los recursos y los workers de simulación y análisis se sirvan desde la subruta y excluyen los datos de entrenamiento de `dist/`.

Las [pruebas de accesibilidad](../tests/e2e/accessibility.spec.ts) incluyen axe, teclado, foco, movimiento reducido, un ancho de 320 px y ampliación al 200 % mediante CSS. Estas comprobaciones tienen alcance limitado. Queda pendiente probar con lectores de pantalla y dispositivos físicos.

## Caso reproducible y resultados

La interfaz y Vitest leen [Sucursal con respaldo](../src/scenarios/branch-backup.json). Vite lo incluye en la compilación como texto para validar la entrada antes de simular. Podés [reproducir el caso en un minuto](guia.md#demo-de-60-segundos) y comparar el resultado con las pruebas del motor.

| Condición | Ruta | Ida | Entrega | Sin atender |
|---|---|---:|---:|---:|
| Inicial o ab reparado | a → b → d | 10 ms | 80 Mbps | 0 Mbps |
| ab caído | a → c → d | 24 ms | 50 Mbps | 30 Mbps |
| ab caído y ac ampliado a 100 Mbps en copia | a → c → d | 24 ms | 80 Mbps | 0 Mbps |
| ab y ac caídos | Sin ruta | No disponible | 0 Mbps | 80 Mbps |

Las pruebas de navegador comprueban la vista previa, la aplicación, el deshacer y la conservación del JSON tras analizar fallas. En N-05, los flujos de 60 y 40 Mbps reciben 30 y 20 Mbps. El flujo inverso recibe sus 50 Mbps. N-06 comprueba el desempate por IDs y la demanda cero. Los recorridos de Chromium cubren recarga, zoom del mapa, falla, inspección, restauración y aislamiento a 390 y 1440 px, con movimiento reducido en móvil.

## Verificar la demo pública

Con la misma versión compilada en `dist/` y Chromium instalado, ejecutá la suite contra el sitio publicado. Cada prueba usa un contexto de navegador aislado.

```sh
PAGES_URL=https://sebastefanelli.github.io/network-ai/ npm run test:e2e -- --workers=3
```

## Publicación en GitHub Pages

[GitHub Pages admite repositorios públicos con GitHub Free](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). El costo previsto para esta demo dentro de los límites del servicio es USD 0. La aplicación no usa backend, claves, servicios de inferencia ni telemetría propia.

1. Para publicar tu propia copia, subí el proyecto a un repositorio público de GitHub.
2. En **Settings → Pages**, elegí **GitHub Actions** como origen.
3. En **Actions → Verificar y publicar**, elegí **Run workflow** sobre la rama a publicar. Abrí la URL que devuelve el trabajo de publicación y recargala.

El [flujo](../.github/workflows/verify.yml) valida cada push y pull request. Solo la ejecución manual puede publicar y sube únicamente `dist/` tras superar los controles. La base local es `/network-ai/`. En Actions se calcula con el nombre real del repositorio para sitios de proyecto. Para otro alojamiento estático, configurá `SITE_BASE` con la subruta entre barras antes de compilar y ejecutar Playwright.

Por ejemplo, si el repositorio se llama `networkAI`, conservá las mayúsculas en ambos comandos.

```sh
SITE_BASE=/networkAI/ npm run build
SITE_BASE=/networkAI/ npm run test:e2e -- --workers=3 delivery.spec.ts demo.spec.ts
```

Después del despliegue, el flujo compara la suma SHA-256 del HTML público con la de `dist/index.html`. Si falla ese paso, revisá la URL de Pages y la versión servida antes de repetir el despliegue. Para comprobar la interacción en la URL pública, repetí la demo de 60 segundos.

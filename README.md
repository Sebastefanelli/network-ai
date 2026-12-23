# Network AI · Simulador de redes y predicción de congestión

[**Abrir la demo**](https://sebastefanelli.github.io/network-ai/) · [Guía de uso](docs/guia.md) · [Evaluación del modelo](ml/README.md) · [Pruebas y despliegue](docs/desarrollo.md)

**¿Qué enlace se saturaría si aumenta el tráfico?** Diseñá una red, simulá un pico de demanda y compará dos soluciones antes de aplicarlas. Podés ampliar la capacidad de un enlace o desviar el tráfico por otra ruta.

La aplicación usa **React y TypeScript** para simular la red en el navegador. El modelo entrenado con **Python y scikit-learn** también se ejecuta localmente. La demo funciona sin registro ni instalación.

[![Red de oficina a los 20 segundos. El mapa marca el enlace entre Router principal y Switch A con 95 Mbps de demanda sobre 100 Mbps de capacidad y un riesgo estimado del 48,88 %.](docs/red-de-oficina.png)](https://sebastefanelli.github.io/network-ai/)

## Demo de 60 segundos

1. Abrí **Red de oficina** y pulsá **Probar IA**. A los 20 s, la red todavía entrega todo el tráfico. El mapa marca en violeta **Router principal → Switch A**, que ya recibe 95 de 100 Mbps.
2. Pulsá **Probar solución**. El simulador compara dos copias de la red. A los 25 s, la demanda del enlace llega a 120 Mbps. Con la capacidad original quedan 20 Mbps sin atender. Al ampliar a 200 Mbps, la carga baja al 60 %.
3. Cerrá la comparación sin aplicar cambios y pulsá **Comprobar en 10 s**. El registro confirma que la alerta llegó **5 segundos antes de la saturación**.

[Ver la prueba automatizada de este recorrido](tests/e2e/monitor.spec.ts)

## Qué podés explorar

| Pregunta | Cómo probarla |
|---|---|
| ¿El ping confirma que hay capacidad suficiente? | En [Sucursal con respaldo](docs/guia.md#hacer-un-ping-simulado-en-modo-simple), cortá el enlace principal. El ping todavía responde en 48 ms, pero el respaldo solo entrega 50 de los 80 Mbps pedidos. |
| ¿Qué pasa si se combinan varios usos? | [Creá una topología](docs/guia.md#editar-y-reproducir-una-red) o elegí uno de los siete escenarios. Combiná navegación, streaming, videollamadas y descargas en una demanda para descubrir el tramo limitante. |
| ¿Conviene ampliar o desviar? | En [Tienda · Black Friday](docs/guia.md#probar-la-tienda-y-elegir-una-ruta), ambas opciones entregan los 120 Mbps del pico. El desvío aprovecha los enlaces existentes y agrega 3 ms de ida. |
| ¿Dónde se interrumpe una respuesta? | En [Dos redes con IPv4](docs/guia.md#probar-ipv4-en-un-minuto), quitá una ruta de retorno. Seguí el ping hasta el router que lo detiene y probá la corrección sugerida. |

## Cómo está hecho

Un **motor determinista en TypeScript** alimenta la interfaz, compara soluciones y genera los datos de entrenamiento. La misma secuencia de eventos produce el mismo resultado a 1× y a 5×.

| Componente | Decisión técnica |
|---|---|
| [Editor visual](src/features/Lab.tsx) | React Flow y Vite. Mover equipos en el mapa conserva la latencia de los enlaces. La interfaz admite teclado, modo oscuro y movimiento reducido. |
| [Motor de red](src/engine/simulate.ts) | En modo simple, Dijkstra busca el camino de menor retardo. En avanzado, el tráfico sigue las IP, máscaras, gateways y rutas estáticas. El motor calcula todas las rutas antes de repartir la capacidad por sentido. |
| [Simulación en segundo plano](src/worker/) | Web Workers ejecutan el reloj y los análisis sobre copias. Cada corrida tiene un identificador para descartar respuestas antiguas cuando cambia la red. |
| [Escenarios y persistencia](src/domain/) | Zod valida el JSON antes de reemplazar la sesión. IndexedDB conserva la topología, los eventos y el segundo actual. Se puede exportar la red para reproducir una falla. |
| [Predicción](src/ml/) | Python y scikit-learn entrenan el modelo fuera de la aplicación. El navegador evalúa los árboles exportados en JSON con TypeScript, sin servidor de inferencia. |

## Qué predice la IA

Para cada sentido de un enlace, el modelo usa **20 segundos de historial** y estima la probabilidad de alcanzar el 100 % de capacidad en los **próximos 10 segundos**. Solo el simulador consulta el tráfico programado para probar soluciones.

Para ver por qué importa la tendencia, pulsá **Probar IA** en estos dos escenarios y después **Comprobar en 10 s**.

| Escenario | Carga a los 20 s | Riesgo estimado | Qué ocurrió |
|---|---:|---:|---|
| Estudio audiovisual | 81 % y subiendo | 90,35 % | Se saturó a los 30 s |
| Biblioteca IPv4 | 81 % estable | 5,02 % | Se mantuvo por debajo del límite |

### Resultados sobre datos sintéticos

El [modelo de 360 árboles](ml/train.py) se evaluó con familias de redes y semillas distintas de las de entrenamiento. Para medir la **alerta temprana**, se compararon los tres métodos en 68.269 ventanas de prueba con tráfico activo y carga inferior al 100 %.

| Método | Precisión | Sensibilidad | F1 | Falsas alarmas por 100 casos negativos |
|---|---:|---:|---:|---:|
| Regla de carga ≥ 80 % | 32,14 % | 74,62 % | 0,449 | 9,03 |
| Regresión logística anterior | 52,65 % | 53,04 % | 0,528 | 2,74 |
| **Árboles calibrados** | **72,44 %** | **66,95 %** | **0,696** | **1,46** |

La regla del 80 % detectó más casos positivos. Los árboles generaron menos falsas alarmas. En una medición por episodios, el modelo anticipó **235 de 290 saturaciones con al menos 5 s de margen**, frente a 200 de la regresión anterior.

[Metodología y reproducción](ml/README.md) · [Métricas completas](public/ml/metrics.json) · [Paridad entre Python y TypeScript](tests/parity/model.test.ts)

## Ejecución local

Necesitás [Node.js 24](.nvmrc) y npm. El repositorio incluye el modelo entrenado.

```sh
git clone https://github.com/Sebastefanelli/network-ai.git
cd network-ai
npm ci
npm run dev
```

Abrí [localhost:5173/network-ai/](http://localhost:5173/network-ai/). Para verificar el proyecto, ejecutá los controles en otra terminal desde la raíz.

```sh
npm run check          # ESLint, TypeScript estricto y Vitest
npm run test:parity    # Compara las predicciones con los resultados de Python
npm run build          # Genera el sitio estático en dist/
npx playwright install chromium
npm run test:e2e       # Prueba escritorio y móvil en Chromium
```

[GitHub Actions](.github/workflows/verify.yml) ejecuta estos controles en cada push y pull request. La publicación en GitHub Pages se inicia manualmente y solo distribuye `dist/` después de superar las pruebas.

## Alcance y límites

- El laboratorio admite hasta **50 equipos, 120 enlaces y 100 demandas** por escenario. Cada ejecución dura hasta 600 segundos simulados.
- El motor calcula caudales agregados por segundo. Los paquetes animados ilustran el recorrido. El ping suma retardos de ida y vuelta. Quedan fuera TCP, colas, ICMP real y protocolos de enrutamiento dinámico.
- Cada flujo queda limitado por el tramo más restrictivo de su ruta. Con varios cuellos de botella, el reparto en una sola pasada puede dejar capacidad libre.
- El modelo se evaluó con tráfico sintético. Su desempeño en redes reales queda por validar. Los diagnósticos de cortes y errores IPv4 usan reglas y comprobaciones del simulador.

[Especificación y criterios de aceptación](specs.md) · [Casos de prueba](tests/) · [Abrir Network AI](https://sebastefanelli.github.io/network-ai/)

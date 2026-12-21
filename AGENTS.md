# Network AI · Instrucciones para el agente de desarrollo

Estas instrucciones rigen en todo este repositorio. Leé [la especificación](specs.md) antes de tocar código. La meta es que una persona pueda cortar un enlace, entender el cambio de ruta y contrastar un pronóstico con lo que ocurrió. El laboratorio se ejecuta íntegramente en el navegador.

## Cómo iniciar una tarea

1. Revisá el árbol, el estado de Git, los scripts y las pruebas existentes. Preservá los cambios del usuario. Si solo están estos dos documentos, empezá por N0 y N1 de la especificación.
2. Identificá el hito pedido y los criterios N-xx correspondientes. Si te piden implementar todo el proyecto, avanzá en orden y verificá cada hito antes del siguiente. No hace falta esperar entre hitos.
3. Para cambios de cálculo, reproducí el caso primero con una prueba. Para cambios visuales, definí qué podrá hacer el usuario y comprobalo en el navegador.
4. Si falta un detalle menor, elegí la variante más simple que respete los contratos y registrá el supuesto. Si cambia el comportamiento acordado, actualizá especificación, ejemplos y pruebas juntos.
5. Al cerrar, informá qué se implementó, cómo probarlo, qué controles pasaron y qué quedó sin verificar. No declares resultados de entrenamiento o despliegues que no ejecutaste.

## Entorno y límites

- Proyecto independiente con npm, Node LTS compatible con Vite, React, TypeScript estricto y `@xyflow/react`. Fijá la versión de Node en `.nvmrc` y guardá `package-lock.json`. Evitá dependencias que dupliquen capacidades del stack.
- UI y textos de ayuda en español. Identificadores de código en inglés. Mostrá Mbps, ms y segundos en cada vista. Separá los valores completos del redondeo para presentación.
- Presupuesto de ejecución de la demo de USD 0. Todos los recursos se sirven desde el sitio estático. Sin backend, cuentas, claves, telemetría, CDNs externas ni consultas a redes reales. El laboratorio procesa grafos ficticios.
- Python y scikit-learn solo para entrenar, evaluar y exportar fuera del navegador. No hagas depender la compilación de una GPU ni del reentrenamiento. No agregues un chatbot como sustituto del predictor.

## División del código

| Ruta propuesta | Responsabilidad |
|---|---|
| `src/domain/` | Tipos, validación, versiones y unidades. Sin dependencias de React. |
| `src/engine/` | Rutas, carga por dirección, entrega, fallas y comparación de alternativas. Funciones puras. |
| `src/worker/` | Reloj lógico, cola de comandos y respuestas con identificador de corrida. |
| `src/features/` | Editor, controles de reproducción, inspector, comparador y panel de pronóstico. |
| `src/ml/` | Ventanas causales, validación del artefacto y evaluación de la regresión logística. |
| `src/scenarios/` | Escenarios versionados con resultados reproducibles. |
| `ml/` | Generación de datos, particiones, entrenamiento, informe y casos de paridad. |
| `tests/` | Casos de referencia compartidos, pruebas de integración y recorridos con Playwright. |

## Reglas de implementación

- Mantené separadas las coordenadas del editor y las propiedades de red. Mover un router en pantalla no modifica su latencia. El grafo de dominio es la única fuente de verdad.
- Ejecutá cada segundo lógico como una transición determinista. Calculá todas las rutas antes de repartir capacidad. Usá el mismo motor para la vista, el análisis de alternativas y la generación de datos. Exportá observaciones desde TypeScript para Python.
- Los eventos del mismo instante se aplican en orden estable. Al reiniciar o cambiar de escenario, invalidá respuestas del worker anteriores. Comprobá que pausar, reanudar y cambiar la velocidad no alteran la secuencia.
- Las recomendaciones deben reproducirse sobre una copia del escenario. Mostrá los efectos adversos y dejá la aplicación del cambio en manos del visitante.
- Al importar, validá tamaño, estructura, referencias y números finitos antes de reemplazar el estado. Tratá nombres como texto. Un archivo dañado debe dejar intacta la sesión.
- Separá visualmente observación, simulación y pronóstico. Si el modelo falta o es incompatible, informalo y conservá la simulación y la referencia estadística.
- Asegurá una alternativa por teclado a arrastrar, conectar y cortar. Etiquetá enlaces con texto o símbolos además del color. Probá movimiento reducido, pantalla angosta y zoom.

## Comandos que debe ofrecer el repositorio

En un repositorio vacío, inicializá Vite sin sobrescribir estos documentos. Instalá dependencias con `npm install` la primera vez. Después usá `npm ci`. Creá y documentá estos scripts en los hitos en que se necesitan.

| Comando | Resultado esperado |
|---|---|
| `npm run dev` | Demo local con la topología inicial. |
| `npm run check` | Lint, TypeScript sin emisión y pruebas unitarias no interactivas. |
| `npm run build` y `npm run preview` | Compilación en `dist/` y vista previa de producción. |
| `npm run test:e2e` | Playwright contra la compilación. Preparar Chromium con `npx playwright install chromium`. |
| `npm run dataset` | En N4, exportación determinista de corridas y particiones a `ml/data/`. |
| `python -m ml.train` | En N4, con entorno virtual y `ml/requirements.txt` instalado, artefacto JSON, métricas y predicciones de control. |
| `npm run test:parity` | En N4, comparación Python/TypeScript con los casos exportados. |

## Verificación y entrega

- En cada cambio ejecutá los controles aplicables, incluyendo `npm run check` y `npm run build` cuando ya existan. Para la interfaz, probá el flujo de falla y recuperación en escritorio y móvil. Explicá cualquier impedimento concreto.
- Para entregar la demo, configurá Vite con la base del repositorio. Usá `import.meta.env.BASE_URL` para escenarios y artefactos. Probá la app bajo `/network-ai/` y recargá la URL. Evitá rutas que exijan reescrituras del servidor.
- Prepará CI para validar los cambios y un flujo de GitHub Pages que publique solo `dist/` tras controles exitosos. Dejá el despliegue manual salvo pedido de publicación automática. Mantené fuera del sitio datos crudos, cachés y entornos virtuales.
- Incluí en el README una demo de 60 segundos, cómo levantar el proyecto, supuestos del simulador, un caso reproducible, resultados medidos y limitaciones del modelo. No mezcles el trabajo con CloudArchitect AI.

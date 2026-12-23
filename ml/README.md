# Experimento de saturación a diez segundos

La pregunta es si la carga ofrecida en un sentido de un enlace operativo llegará al 100 % al menos una vez entre t + 1 y t + 10. Se incluyen direcciones activas sin tráfico. Se excluyen enlaces caídos y ventanas cuyo intervalo de observación o de evaluación esté incompleto o cambie de estado, de capacidad o de rutas.

## Reproducción

Desde la raíz, con Node 24, npm y Python 3.14, ejecutá estos comandos. La demo distribuida usa el artefacto incluido y funciona sin ejecutar Python.

```sh
npm ci
python -m venv .venv
source .venv/bin/activate
python -m pip install -r ml/requirements.txt
npm run dataset
python -m unittest ml.test_train
python -m ml.train
npm run test:parity
```

Los datos crudos y el manifiesto se regeneran en `ml/data/` y se excluyen del sitio y del control de versiones. El entrenamiento escribe [el modelo](../public/ml/model.json), [el informe](../public/ml/metrics.json) y [los casos de control](parity.json). Solo los dos primeros se sirven al navegador. La paridad se verifica en CI sin reentrenar.

## Datos y particiones

[El generador](generator.ts) ejecuta el motor del simulador. Las 60 familias iniciales combinan caminos principales y alternativos con tráfico de ida y vuelta, ruido, estacionalidad, ráfagas, mesetas y rampas. Las 60 adicionales combinan de 2 a 9 clientes y de 1 a 8 saltos después de un switch compartido. Incluyen escalones periódicos, ondas con ruido y crecimientos lineales con meseta. Cada familia usa dos semillas con dos variantes de capacidad y eventos. Las corridas duran 180 s. Ningún ejemplo de la interfaz se usa para entrenar.

Cada bloque de 20 familias usa la permutación (7i + 3) módulo 20 y asigna 14, 3 y 3 a entrenamiento, validación y prueba. Ninguna familia o semilla cruza particiones. Las 18 familias de validación ordenadas por ID se alternan entre calibración y selección, empezando por calibración. Se mantienen las particiones originales de la versión 2. Las familias adicionales aportan una comparación nueva con la [versión anterior congelada](baseline.json).

| Uso | Corridas | Ventanas | Positivas |
|---|---:|---:|---:|
| Entrenamiento | 336 | 926.736 | 50.834 |
| Calibración | 36 | 84.272 | 3.583 |
| Selección de tamaño y umbral | 36 | 98.060 | 5.280 |
| Prueba | 72 | 185.076 | 12.936 |

Para ajustar los árboles se conservan todas las ventanas con actividad en el historial y una de cada veinte posiciones para las demás. Se ajustan 413.277 ventanas. Validación y prueba conservan todas las observaciones válidas.

## Método

El [entrenamiento](train.py) usa HistGradientBoostingClassifier. Cada árbol corrige el puntaje acumulado. Las 21 entradas del [predictor](../src/ml/windows.ts) solo usan las últimas 20 observaciones. A las 14 de la regresión anterior se agregan una proyección lineal sobre diez muestras, cantidad de cambios, último cambio, distancia al máximo reciente, desvío de los incrementos recientes, diferencia de pendientes y segundos proyectados al límite en rampas uniformes. Se redondean a ocho decimales para la evaluación de los cortes. El simulador conserva los valores completos.

Se comparan 30, 60, 90, 120, 160, 200, 280 y 360 árboles de hasta 15 hojas. Para cada candidato se ajusta una sigmoide de calibración sobre su puntaje en las familias de calibración. Se elige por menor error de Brier en validación con tráfico activo y carga inferior al 100 %. Ganaron 360 árboles con 0,01695. La búsqueda se limitó a ese tamaño para mantener la inferencia local liviana. Se maximiza F1 en validación antes de la saturación. El umbral resultó 35,24 %. La prueba se evalúa después de fijar estos parámetros. La regla del 80 % y la regresión logística anterior conservan sus umbrales originales.

El JSON versión 3 incluye el puntaje inicial, las bifurcaciones (atributo, corte, hijo izquierdo e hijo derecho), las hojas (aporte al puntaje), la ganancia y el desplazamiento de la sigmoide. La exportación usa la representación interna de la versión fijada de scikit-learn. Al actualizar la biblioteca hay que verificar la paridad. El navegador exige índices válidos y recorridos sin ciclos. Un artefacto incompatible deja operativa la regla del 80 %.

## Resultados sobre los mismos datos de prueba

| Enlaces con tráfico y carga menor al 100 % | Sensibilidad | Precisión | F1 | Falsas alarmas por 100 negativos | Brier | Error de calibración |
|---|---:|---:|---:|---:|---:|---:|
| Regla del 80 % | 74,62 % | 32,14 % | 0,449 | 9,03 | — | — |
| Regresión anterior | 53,04 % | 52,65 % | 0,528 | 2,74 | 0,03424 | 1,04 % |
| Árboles calibrados | 66,95 % | 72,44 % | 0,696 | 1,46 | 0,02402 | 0,20 % |

En estas 68.269 ventanas, los árboles detectaron 2.479 de 3.703 positivos frente a 1.964 de la regresión. El error de calibración esperado (ECE) pondera por cantidad de muestras la diferencia absoluta entre probabilidad y frecuencia medias en diez bandas de igual ancho. Brier es el error cuadrático medio de la probabilidad. Menor es mejor en ambos casos. Antes de calibrar los árboles se obtuvo 0,49 % de ECE y 0,02408 de Brier en este subconjunto. Un ECE bajo no garantiza que cada predicción individual sea correcta.

Se midieron 290 inicios por sentido de enlace con diez segundos previos sin saturación y diez pronósticos evaluables. Se cuenta la primera alerta en ese intervalo. Los episodios omitidos cuentan como cero segundos de aviso. Un mismo episodio puede aportar varias ventanas positivas. Esto permite mejorar la sensibilidad por ventana y aun así omitir dos episodios más.

| Método | Detectados | Aviso de al menos 5 s | Margen medio |
|---|---:|---:|---:|
| Regla | 271 | 257 | 7,47 s |
| Regresión anterior | 254 | 200 | 5,57 s |
| Árboles calibrados | 252 | 235 | 7,23 s |

El [informe](../public/ml/metrics.json) incluye matrices, prevalencia y métricas por subconjunto. Entre las 83.912 ventanas originales sin saturación, la sensibilidad pasó de 49,08 % a 61,46 %. En las 91.583 ventanas equivalentes de las familias nuevas pasó de 69,39 % a 89,61 %. Ambos grupos incluyen sentidos ociosos. El F1 global en las 185.076 ventanas fue 0,903 frente a 0,853 de la regresión y 0,771 de la regla.

## Límites y simulación programada

Las ventanas se solapan y varios enlaces pueden compartir flujos. Las redes son sintéticas y algunas series periódicas son más fáciles de anticipar que el tráfico real. Los escenarios públicos son ejemplos didácticos y se consultaron durante el desarrollo. No forman parte de la prueba independiente. No hay una garantía de acierto ante cambios imprevistos. La vista de tráfico programado ejecuta en otro worker los eventos futuros conocidos durante hasta diez segundos. No participa en el entrenamiento, el pronóstico ni sus métricas.

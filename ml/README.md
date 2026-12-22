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

El [generador](generator.ts) ejecuta el motor TypeScript. Las 60 familias combinan una ruta principal de 1 a 5 enlaces y una alternativa de 2 a 13. Cada familia tiene dos semillas y cada semilla dos variantes de capacidad y eventos. Una cambia la capacidad en 100 s. La otra corta un enlace en 75 s y lo repara en 125 s. Cada corrida dura 180 s y tiene tráfico en ambos sentidos. Las familias 0 a 39 incluyen tendencia, estacionalidad, mesetas, ráfagas y ruido. Las demás incluyen rampas, escalones, descensos y demanda constante. No se usan escenarios de la interfaz para entrenar.

Se mantienen las 20 familias anteriores y su partición. Cada bloque de 20 asigna las familias en orden (7i + 3) módulo 20 a entrenamiento, validación y prueba en proporción 14/3/3. Ninguna familia o semilla cruza particiones. Las nueve familias de validación ordenadas por ID se alternan entre calibración y selección del umbral, empezando por calibración.

| Uso | Corridas | Ventanas | Positivas |
|---|---:|---:|---:|
| Entrenamiento | 168 | 427.872 | 40.722 |
| Calibración | 20 | 44.872 | 2.530 |
| Umbral | 16 | 38.240 | 3.620 |
| Prueba | 36 | 91.896 | 10.684 |

## Método

La versión 2 conserva los seis atributos iniciales de 20 s (carga actual, media, máximo, desvío poblacional, pendiente y diferencia a cinco segundos). Agrega la media de los últimos cinco segundos, crecimiento y aceleración entre bloques de cinco, variación absoluta reciente, cercanía al límite, proyección acotada del crecimiento, cruce proyectado en una rampa uniforme y estabilidad por debajo del límite. El [cálculo en el navegador](../src/ml/windows.ts) solo recibe observaciones pasadas. Los diez segundos posteriores sirven para verificar el resultado.

El [entrenamiento](train.py) ajusta StandardScaler y LogisticRegression sobre entrenamiento. Una segunda regresión de una variable transforma el puntaje en probabilidad mediante sigmoide con ganancia y desplazamiento estimados sobre calibración. Se maximiza F1 en validación con carga actual menor al 100 %. El umbral resultó 43,23 %. La versión 1 se conserva [sin cambios](baseline.json), incluido su umbral del 43,95 %. La comparación usa las mismas ventanas para ambas y para la regla del 80 %. La interfaz prefiere el método con mayor F1 general entre el modelo actual y la regla.

## Resultados

| Enlaces con tráfico y carga menor al 100 % | Sensibilidad | Precisión | F1 | Falsas alarmas por 100 negativos | Brier | Error de calibración |
|---|---:|---:|---:|---:|---:|---:|
| Regla del 80 % | 73,06 % | 29,31 % | 0,418 | 25,88 | — | — |
| Anterior | 38,07 % | 38,95 % | 0,385 | 8,77 | 0,09877 | 4,31 % |
| Actual | 49,08 % | 47,89 % | 0,485 | 7,84 | 0,08804 | 3,11 % |

En estas 23.276 ventanas, la nueva versión detectó 1.463 de 2.981 positivos frente a 1.135. El error de calibración esperado (ECE) promedia por cantidad de muestras la diferencia absoluta entre probabilidad media y frecuencia en diez bandas de igual ancho. Brier es el error cuadrático medio de la probabilidad. En ambas métricas es mejor un valor menor. Antes de la calibración, la nueva regresión obtuvo 3,89 % de ECE y 0,08825 de Brier en este subconjunto. En el conjunto completo la calibración por sí sola empeoró ligeramente ambos valores (ECE de 0,93 a 0,98 % y Brier de 0,02566 a 0,02588). Aun así, mejoraron frente al modelo anterior (1,34 % y 0,02847). Las estimaciones intermedias siguen siendo optimistas sobre el riesgo de saturación. En la banda de 45 % a menos de 60 % el modelo actual estimó 52,54 % en promedio y se observó 39,07 %.

Se midieron también 226 inicios por sentido de enlace con diez segundos previos sin saturación y diez pronósticos evaluables. Se cuenta la primera alerta en ese intervalo. Los episodios omitidos cuentan como cero segundos de aviso.

| Método | Detectados | Aviso de al menos 5 s | Margen medio |
|---|---:|---:|---:|
| Regla | 209 | 199 | 7,31 s |
| Anterior | 179 | 76 | 3,85 s |
| Actual | 193 | 145 | 5,08 s |

El [informe completo](../public/ml/metrics.json) incluye matrices de confusión, todas las ventanas, el subconjunto sin saturación, el de tráfico activo y los resultados separados para las familias originales y adicionales. En las 16.973 ventanas originalmente sin saturación, incluyendo sentidos ociosos, la sensibilidad subió de 37,61 % a 41,46 %, pero las falsas alarmas pasaron de 3,40 a 3,56 por 100 negativos y el ECE de 2,63 a 2,83 %. En las 66.939 ventanas equivalentes de las familias adicionales la sensibilidad pasó de 38,24 % a 51,77 % y las falsas alarmas bajaron de 1,90 a 1,57.

Las ventanas se solapan y varios enlaces pueden compartir un mismo flujo. Los conteos no representan ensayos independientes. Todos los resultados son sintéticos. Un salto inesperado sin señales previas puede pasar inadvertido. Las pruebas adicionales en redes creadas a mano están en tests/unit/monitor.test.ts y tests/e2e/monitor.spec.ts.

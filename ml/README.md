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

[El generador](generator.ts) utiliza exclusivamente [el motor de la aplicación](../src/engine/simulate.ts). Cada una de las 20 familias tiene una combinación distinta de longitudes de ruta principal (1 a 5 enlaces) y alternativa (2 a 5). Los retardos respectivos son 2 y 8 ms por salto. Cada familia tiene dos semillas exclusivas. Cada semilla se prueba en dos variantes de capacidad y eventos, con el mismo perfil de tráfico. Una cambia la capacidad en 100 s. La otra corta un enlace en 75 s y lo repara en 125 s.

Las corridas duran 180 segundos. Hay demanda en ambos sentidos, con tendencia creciente o decreciente, componente sinusoidal, meseta entre 55 y 79 s, ráfagas y ruido de un generador congruencial de 32 bits. La semilla fija los parámetros. El caso didáctico «Hora pico» queda fuera del conjunto.

Antes de crear ventanas se permutan las familias mediante (7i + 3) módulo 20 y se asignan 14, 3 y 3 familias a entrenamiento, validación y prueba. Las dos variantes de cada semilla se mantienen juntas. [El entrenamiento](train.py) comprueba el manifiesto, la separación de familias y semillas y la presencia de ambas clases. Los porcentajes 70/15/15 corresponden a corridas. El número de ventanas por corrida depende de la topología y las interrupciones.

| Partición | Corridas | Ventanas | Positivas |
|---|---:|---:|---:|
| Entrenamiento | 56 | 87.968 | 11.252 |
| Validación | 12 | 15.992 | 2.426 |
| Prueba | 12 | 18.920 | 2.640 |

## Método

Para cada dirección se guarda la carga ofrecida por segundo y un identificador de tramo estable. La firma del tramo incorpora ambos extremos, estado, capacidad y las rutas completas de todos los flujos que pasan en ese sentido. La presencia de un cambio en cualquiera de los 30 segundos invalida la muestra. Solo los primeros 20 segundos aportan atributos, en este orden.

1. Carga actual, como cociente entre demanda y capacidad.
2. Media de esos 20 valores.
3. Máximo.
4. Desvío estándar poblacional.
5. Pendiente de mínimos cuadrados por segundo.
6. Carga actual menos la de cinco segundos atrás.

El objetivo usa exclusivamente los diez segundos posteriores. Se ajustan StandardScaler y LogisticRegression con entrenamiento. Se elige por F1 en validación el umbral de probabilidad 0,439450621827779 (F1 de validación 0,8423). Las dos reglas se evalúan sobre las mismas ventanas finales sin reajuste. Se presenta por defecto el método de mayor F1 global en prueba, con preferencia por la referencia en empate. El resultado de prueba compara los métodos fijos y no es una segunda evaluación independiente de esa elección.

## Resultados medidos

Las matrices tienen filas de clase observada y columnas de alerta, ambas en orden negativo y positivo. Las falsas alarmas se expresan por cada 100 ventanas negativas.

| Ventanas | Método | Prevalencia | Precisión | Sensibilidad | F1 | Falsas alarmas | Matriz [[VN, FP], [FN, VP]] |
|---|---|---:|---:|---:|---:|---:|---|
| Todas (18.920) | Carga ≥ 80 % | 13,95 % | 55,64 % | 91,06 % | 0,691 | 11,78 | [[14363, 1917], [236, 2404]] |
| Todas | Regresión logística | 13,95 % | 77,18 % | 81,59 % | 0,793 | 3,91 | [[15643, 637], [486, 2154]] |
| Carga actual < 100 % (16.973) | Carga ≥ 80 % | 4,59 % | 22,87 % | 69,70 % | 0,344 | 11,31 | [[14363, 1831], [236, 543]] |
| Carga actual < 100 % | Regresión logística | 4,59 % | 34,72 % | 37,61 % | 0,361 | 3,40 | [[15643, 551], [486, 293]] |

La regresión redujo las falsas alarmas pero detectó 293 de los 779 positivos que aún no estaban saturados. La referencia detectó 543. Si importa anticipar el mayor número posible de saturaciones, la referencia puede ser preferible. La paridad entre Python y TypeScript cubrió 40 ejemplos, con error máximo absoluto de probabilidad de 4,44 × 10⁻¹⁶.

## Límites

Las ventanas sucesivas se superponen y varias direcciones comparten tráfico. Los recuentos no representan ensayos independientes. Las direcciones sin tráfico facilitan los negativos y pueden reducir la tasa global de falsas alarmas. Solo hay tres familias de prueba y dos caminos por topología. El modelo no fue calibrado ni validado con datos reales. Las caídas imprevisibles están fuera del objetivo. El nivel de riesgo indica una probabilidad estimada de saturación, no un porcentaje de pérdida de paquetes.

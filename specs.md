# Network AI · Especificación funcional y técnica

**Versión 1.0 · Proyecto de portfolio · Destino previsto: GitHub Pages**

## 1. Experiencia que queremos construir

Un estudiante, administrador de redes o entrevistador abre el enlace y puede armar una red desde cero o elegir un ejemplo guiado. En Sucursal con respaldo hay dos rutas entre una sucursal y un centro de datos. Al cortar el camino principal, el tráfico migra, la capacidad de respaldo resulta insuficiente y una recomendación muestra cómo recuperar el caudal. Puede modificar la topología y repetir el experimento. Un segundo escenario permite comprobar si un modelo anticipa una congestión.

**Pregunta de producto.** ¿Puede una persona explicar en menos de dos minutos qué enlace limita el servicio, cuánto tráfico se pierde y qué cambio lo recuperaría? Usar esta pregunta en pruebas de usabilidad. Es un objetivo pendiente de medición.

**Alcance.** La primera versión utilizable incluye simulación, edición, persistencia y comparación. La versión de portfolio agrega predicción entrenada y evaluada. Se modelan flujos agregados en intervalos de un segundo. Quedan fuera TCP, colas de paquetes, protocolos dinámicos reales, VLAN, configuración de equipos físicos y descubrimiento de redes físicas.

## 2. Recorrido de la demo

1. Abrir «Sucursal con respaldo». Ver una demanda de 80 Mbps y la ruta principal resaltada. El reloj arranca en pausa con el resultado inicial calculado.
2. Elegir «Cortar» junto a «Cable» y tocar el enlace Sucursal ↔ Principal. Recalcular en ese instante y destacar los saltos de la ruta alternativa. Registrar el evento con hora lógica y motivo.
3. Seleccionar «Ver cuello de botella». Mostrar demanda, capacidad, entrega y tráfico sin atender. Permitir inspeccionar cualquier enlace en ambos sentidos.
4. Pulsar «Comparar mejora». Previsualizar el aumento del enlace de respaldo de 50 a 100 Mbps. Conservar el original hasta pulsar «Aplicar». Permitir deshacer.
5. Restaurar o reiniciar. Abrir «Hora pico» y observar cómo cambia el pronóstico al subir la demanda. Al avanzar el reloj, comparar la alerta con el resultado observado.

## 3. Interfaz y comportamiento

- **Inicio.** Sin sesión guardada, abrir un mapa vacío y mostrar los siete escenarios con su propósito. Recuperar la sesión local cuando exista. Funciones abre la guía. Reproducir mantiene el diagnóstico activo. En pantalla completa hay un control de reproducción dentro del mapa.
- **Prueba guiada.** Probar IA avanza a 5× sobre el escenario abierto desde el instante actual. Con cables y sin flujos, ofrecer crear una demanda. No agregar tráfico, reiniciar la red ni cargar ejemplos sin intervención del visitante. Al reunir datos, permitir comprobar 10 segundos después el pronóstico de la dirección elegida. Distinguir la IA calibrada de la regla de referencia. En pausa, permitir simular el tráfico programado durante hasta diez segundos en el sentido seleccionado. Ejecutar en un worker independiente sin modificar el reloj ni pasar información futura al modelo.
- **Fallas.** Cortar y restaurar cualquier enlace desde la paleta, por mapa o lista, sin depender del nombre o ID del escenario.
- **Escritorio.** Encabezado con selector de escenario y controles de tiempo. Paleta de dispositivos a la izquierda, lienzo central e inspector contextual a la derecha. Franja inferior con evolución del caudal y eventos. Dar prioridad al diagrama sobre las tarjetas numéricas.
- **Móvil.** El lienzo ocupa el ancho disponible. Inspector en panel desplegable, controles táctiles y lista alternativa de enlaces. Incluir «Ajustar a pantalla» y «Centrar selección».
- **Estados.** Diferenciar operativo, cercano al límite, saturado, caído y sin ruta con símbolos, etiquetas y color. Para la carga usar menos de 80 %, desde 80 % hasta menos de 100 % y desde 100 %. Una carga superior al 100 % expresa demanda excedente. La utilización efectiva nunca supera el 100 %.
- **Ping simple.** Pausar el reloj y seleccionar dos equipos distintos por mapa o listas. Calcular cada sentido con el motor del instante actual sin agregar demanda. Mostrar recorrido animado, alternativa textual, suma de retardos base y diagnóstico. Ante una falla, distinguir falta de conexión, cortes y equipos apagados. Evaluar reparaciones en una copia. Separar el diagnóstico del pronóstico de saturación por sentido. Sin IP ni ICMP.
- **Ping avanzado.** Activación opcional por escenario. El modo simple conserva las direcciones. Configurar clientes y servidores con IPv4, máscara y gateway opcional. Asignar una IP por cable en routers y rutas estáticas con red, máscara y siguiente salto. Elegir interfaces para ping entre routers. Switches transparentes. Comprobar ambos sentidos, mostrar el tramo recorrido y señalar el equipo con el problema. El asistente usa reglas y contrasta propuestas en una copia antes de permitir su aplicación. Poder deshacer. El modelo entrenado solo pronostica carga. Cada demanda en Avanzado comprueba la ida según la sección 5.
- **Pantalla completa.** Ampliar el mapa con la API nativa o cubrir la ventana si no está disponible. Mantener el ajuste de zoom por separado.
- **Edición.** Crear, mover, renombrar y eliminar clientes, servidores, switches y routers. Conectar dos nodos, ajustar capacidad y retardo, crear varias demandas y modificar sus perfiles. Al borrar un nodo, enumerar y eliminar sus referencias en una operación reversible.
- **Tiempo.** Reproducir a 1× o 5×, pausar, avanzar un segundo, reiniciar y consultar los últimos 120 pasos. Pausar para editar. Una edición estructural reinicia el historial tras avisar. Las fallas, reparaciones y cambios de capacidad durante la prueba quedan como eventos reproducibles.
- **Accesibilidad.** Foco visible, controles con nombre accesible, tabla de rutas, estado textual al seleccionar un componente y alternativa a animaciones. La gráfica tiene un resumen numérico.

## 4. Contrato del escenario

Este JSON es el caso mínimo de referencia. Implementar un esquema versionado y usar el mismo archivo en la demo y en pruebas.

```json
{
  "schemaVersion": 1,
  "id": "branch-backup",
  "name": "Sucursal con respaldo",
  "seed": 42,
  "nodes": [
    {"id":"a","kind":"client","name":"Sucursal","x":40,"y":160,"up":true},
    {"id":"b","kind":"router","name":"Principal","x":310,"y":50,"up":true},
    {"id":"c","kind":"router","name":"Respaldo","x":310,"y":270,"up":true},
    {"id":"d","kind":"server","name":"Centro de datos","x":580,"y":160,"up":true}
  ],
  "links": [
    {"id":"ab","a":"a","b":"b","capacityMbps":100,"delayMs":5,"up":true},
    {"id":"bd","a":"b","b":"d","capacityMbps":100,"delayMs":5,"up":true},
    {"id":"ac","a":"a","b":"c","capacityMbps":50,"delayMs":12,"up":true},
    {"id":"cd","a":"c","b":"d","capacityMbps":100,"delayMs":12,"up":true}
  ],
  "flows": [
    {"id":"f1","from":"a","to":"d","profile":[{"t":0,"mbps":80}]}
  ],
  "events": []
}
```

- Cada elemento tiene ID único en su colección. Los nodos admiten `client`, `server`, `switch` y `router`. Coordenadas finitas. Los enlaces son bidireccionales con capacidad independiente por sentido. Excluir bucles y pares duplicados en la primera versión.
- Capacidad en (0, 100000] Mbps, retardo en (0, 10000] ms, demanda por flujo en [0, 100000] Mbps. Extremos existentes y distintos. Perfiles con inicio en cero y segundos enteros estrictamente crecientes. Mantener el último valor hasta el siguiente punto.
- Eventos en orden de tiempo y, a igualdad de tiempo, en orden de inserción. Ejemplos válidos: `{"t":5,"kind":"linkState","id":"ab","up":false}`, `{"t":8,"kind":"nodeState","id":"b","up":true}` y `{"t":10,"kind":"capacity","id":"ac","capacityMbps":100}`. Aplicarlos antes del cálculo del paso.
- Límites iniciales de producto: 50 nodos, 120 enlaces, 100 flujos, 600 segundos por ejecución y archivos de hasta 2 MiB. Validar eventos y perfiles dentro de ese intervalo, de 0 a 599. Rechazar versiones desconocidas con un mensaje accionable.
- Guardar el escenario base y sus eventos en IndexedDB. Exportar e importar JSON. La reproducción parte siempre de la base para evitar aplicar dos veces los eventos. Si el almacenamiento falla, seguir en memoria y ofrecer descarga.

### Simular tráfico

En Demandas, ofrecer «Simular tráfico» en cualquier topología. Los perfiles guiados usan solo la actividad y los usuarios simultáneos enteros no negativos. Mostrar el supuesto, el pico en Mbps y el máximo de usuarios de la ruta. El campo opcional `sale` admite la variante `{ "activity": "streaming", "users": 10 }`. Multiplicar los usuarios por los Mbps por usuario del perfil en el sentido elegido. Usar 0,1 para navegación web (`web`), 5 para streaming Full HD (`streaming`), 1,2 para videollamadas HD (`calls`) y 10 para descargas (`downloads`). Rechazar actividades desconocidas y variantes que mezclen perfiles con operaciones adicionales.

El selector de demanda identifica origen y destino por nombre y distingue el perfil guardado de la actividad que se está editando. Los perfiles sin `sale` dicen «Mbps manuales». En «Combinar actividades», guardar una sola demanda con `sale` de la forma `{"activity":"mixed","counts":{"web":20,"streaming":10,"calls":10,"downloads":2}}`. Validar los cuatro grupos como enteros no negativos con al menos un usuario en total y un pico combinado de hasta 100000 Mbps. Sumar los kbit/s por actividad y convertir una vez a Mbps. Cada fila representa usos simultáneos y una persona puede estar en varias. Las actividades comparten origen, destino, sentido y perfil temporal.

Antes de guardar, reemplazar la demanda elegida en una copia, conservar sus desvíos y las demás demandas. Mostrar el pico combinado, el tramo de mayor carga de toda la red, los sentidos saturados desde el 100 % y las demandas activas sin conexión entre los 25 y 44 s. Separar este resultado del pronóstico con el modelo a los 20 s sobre los siguientes 10 s, usando únicamente el historial simulado hasta los 20 s. Mantener el cálculo de capacidad si falta el modelo.

El modo Personalizado conserva la variante anterior sin `activity`. En el ejemplo Tienda · Black Friday, llamar compras a las operaciones. La propiedad `sale` incluye usuarios simultáneos enteros no negativos (`users`), compras por segundo no negativas (`orders`), tamaño de página en kB (`pageKB`), segundos entre páginas (`interval`) y kB adicionales por compra (`orderKB`). Los tres últimos valores son positivos. Usar el pico en Mbps `(users × pageKB / interval + orders × orderKB) × 8 / 1000`. En todas las variantes, a los 0, 15, 25 y 45 s se aplican respectivamente los factores 1/2, 95/120, 1 y 1/2. Validar que el perfil guardado coincida. El modo manual conserva los puntos y retira el campo al guardar.

La capacidad de la tienda es el máximo entero de usuarios que deja la carga por debajo del 100 % en todos los tramos del sentido elegido durante el pico de 25 a 44 s. Mantener fijas las compras y las demás demandas. Usar el mismo motor, comprobar cada cambio de capacidad, ruta o demanda y señalar el tramo limitante o la ausencia de ruta. Recalcular al aplicar o deshacer mejoras. Esta simulación del perfil programado se mantiene separada de los datos que recibe el predictor.

### Desvíos por demanda

En la versión 1 se agrega el evento `{"t":20,"kind":"divert","id":"main","flows":["sales"]}`. El ID identifica el enlace a evitar. Las demandas deben existir y estar listadas una sola vez. La última preferencia por demanda prevalece hasta reiniciar o deshacer. Al eliminar el cable o una demanda referenciada se descarta el evento asociado. El desvío no corta el cable ni cambia las rutas de otras demandas o del ping. Si no queda un camino válido, intentar la ruta normal. En Avanzado se respetan las IP, los gateways y las rutas estáticas configuradas.

### Extensión compatible de IPv4

En la versión 1, `advanced` es un booleano opcional que por defecto equivale a falso. La propiedad opcional `ip` de cada nodo admite dos variantes.

- Cliente o servidor · `{"kind":"host","address":"192.168.1.10","prefix":24,"gateway":"192.168.1.1"}`. Un gateway vacío se representa con una cadena vacía.
- Router · `{"kind":"router","ports":[{"link":"wan","address":"10.0.0.1","prefix":30}],"routes":[{"network":"192.168.2.0","prefix":24,"via":"10.0.0.2"}]}`. Hasta 64 rutas por router. Solo se permiten interfaces de enlaces incidentes, sin duplicados. Eliminar un cable quita sus interfaces.

Los hosts usan una sola dirección por dispositivo y los routers una por interfaz configurada. Prefijos de interfaz /1 a /30 sin dirección de red ni difusión. Rutas /0 a /32 sin repetir destinos idénticos. El ping comprueba IP únicas en los equipos implicados y consulta la ruta de prefijo más largo, con preferencia por la red conectada ante empate. Cada salto físico puede atravesar switches activos, con selección por retardo. Un router repetido indica un bucle. Las sugerencias verificadas se prueban con el mismo origen, destino, interfaces y segundo lógico.

## 5. Motor determinista

Por cada segundo lógico `t`, producir un resultado inmutable con tiempo, rutas por flujo, caudales, estado de enlaces por sentido, métricas agregadas y eventos aplicados.

1. Aplicar eventos y obtener la demanda de cada flujo. Excluir enlaces y equipos caídos. Clientes y servidores solo pueden actuar como extremos. Switches y routers admiten tránsito.
2. En modo simple, calcular el camino de menor suma de `delayMs` con Dijkstra. Resolver empates por secuencia lexicográfica de IDs de nodo. La métrica de ruta es el retardo base de ida. No incluye congestión ni tiempo de procesamiento.
   En Avanzado, cada demanda se dirige a la IP del destino (primera interfaz configurada si es router). Usar el recorrido IPv4 de ida del ping. Dijkstra resuelve cada tramo local entre vecinos. Conservar la ruta parcial hasta el último equipo alcanzado si falla el envío. Marcarlo en el mapa y explicar qué equipo revisar. Probar las sugerencias con todas las demandas del instante antes de ofrecer su aplicación.
3. Para cada sentido de enlace `e` sumar todas las demandas enrutadas que lo usan. Llamar `D_e` a la suma y `C_e` a la capacidad. Calcular `factor_e = min(1, C_e / D_e)`, usando 1 si la demanda es cero.
4. El caudal entregado a un flujo es su demanda multiplicada por el menor factor en su ruta. Sin ruta, contabilizar el caudal en el tramo recorrido con su factor de capacidad, entregar cero al destino, dejar el retardo en `null` y registrar el motivo. Este reparto conservador en una sola pasada puede dejar capacidad sin utilizar en redes con varios cuellos de botella. Explicar la limitación.
5. La carga ofrecida por dirección es `D_e / C_e`. La utilización efectiva es la suma de caudales entregados que pasan por ese sentido dividida por `C_e`. Para enlaces caídos mostrar «Fuera de servicio» y evitar ratios engañosos.
6. Calcular demanda total, total entregado y diferencia en Mbps. El porcentaje sin atender es la diferencia sobre la demanda, o cero si no hay demanda. Separar lo no atendido por desconexión de lo no atendido por capacidad. Evitar interpretarlo como una tasa de pérdida de paquetes medida.

**Invariantes.** Entrega entre cero y demanda, caudal por sentido dentro del límite, suma de entregado y no atendido igual a demanda. Tolerancia absoluta de 0,000001 Mbps en pruebas. La velocidad de animación, las coordenadas y el orden de los flujos no alteran el resultado.

### Recomendaciones y resiliencia

Antes de la saturación, destacar cada enlace con alerta de IA en el mapa e indicar el sentido en el diagnóstico. Desde ambos, ofrecer una prueba de ampliación en una copia, inicialmente al doble de capacidad hasta el máximo permitido. Permitir probar otros valores. Comparar carga por segundo, pico, instante de saturación y entrega de la red en los siguientes 10 s sin mover el reloj. Solo esta simulación a pedido puede consultar el programa futuro para evaluar la propuesta. Si hay cortes, el riesgo no se materializa o la ampliación no evita el límite, explicarlo y omitir la acción de aplicar en la prueba. Advertir sobre otros problemas que persisten. Aplicar a pedido como evento reversible.

Probar también el desvío de las demandas que atraviesan el enlace en el sentido alertado en su pico. Comparar la ruta normal, la ampliación y el desvío en un mapa de la topología. Mostrar entrega total y retardo de ida de la demanda marcada en el instante del pico. Revisar la entrega media y la demora ponderada en los 10 s. En el instante de aplicación y durante la prueba, descartar desvíos que dejen el enlace al límite, incrementen la carga hasta saturar otro enlace, reduzcan la entrega de algún flujo o coincidan con una caída del tramo objetivo. El análisis es determinista. El modelo estima la probabilidad de saturación con el historial.

Al detectar exceso de demanda, probar en copias cada duplicación individual de capacidad saturada y cada reparación de un enlace caído. Clasificar por mejora en Mbps entregados, luego por menor retardo medio ponderado por caudal y finalmente por ID. En la demo, el acceso directo «Comparar mejora» selecciona la ampliación de ac para estudiar la falla sin reparar ab. El listado completo también muestra la reparación de ab. Excluir cambios sin mejora y explicar empates. Para una ruta alternativa, excluir temporalmente un enlace de la ruta actual, recalcular y comparar los caminos únicos resultantes. Mostrar por separado las opciones que requieren modificar la política de enrutamiento.

Para evaluar puntos únicos de falla, retirar cada componente activo por separado en una copia. Listar qué flujos previamente conectados quedarían aislados y su demanda afectada. Diferenciar aislamiento de reducción de capacidad. Ejecutar este análisis a pedido.

## 6. Inteligencia artificial verificable

**Pregunta.** Para una dirección activa, ¿alcanzará su demanda ofrecida el 100 % de capacidad en alguno de los próximos diez segundos? Mostrar la probabilidad estimada y el horizonte. Una caída imprevisible de un dispositivo queda fuera de este pronóstico.

- **Datos.** Generar localmente corridas con tendencias, estacionalidad, mesetas, ráfagas y ruido reproducible. Variar topologías, capacidades y semillas. Exportar con el motor del simulador. Etiquetar los datos como sintéticos y documentar el generador.
- **Muestra.** Una dirección por instante con 20 observaciones consecutivas. Usar carga actual, media, máximo, desvío poblacional y pendiente lineal de los últimos 20 segundos, más el cambio respecto de cinco segundos atrás. En la versión 2 añadir media reciente, crecimiento, aceleración, variación, cercanía al límite, proyección acotada, cruce lineal y estabilidad bajo el límite. La versión 3 agrega proyección lineal reciente, cantidad de cambios, último cambio, distancia al máximo reciente, variación de los incrementos, cambio de pendiente y segundos proyectados hasta el límite en rampas uniformes. Reiniciar la ventana si cambia capacidad, ruta de los flujos que usan el enlace o estado. Excluir ventanas sin futuro completo o con esos cambios durante el horizonte de evaluación. Nunca leer el perfil futuro como atributo.
- **Particiones.** Separar familias de escenarios y semillas antes de crear ventanas. Reservar aproximadamente 70 % para entrenamiento, 15 % para validación y 15 % para prueba. Las variantes de una corrida van juntas. Verificar presencia de ambas clases y ausencia de solapamientos.
- **Referencia.** Señalar riesgo si la carga actual es al menos 80 %. Comparar el conjunto de árboles de decisión con la regresión logística estandarizada anterior. Seleccionar la cantidad de árboles por error de Brier en validación sobre enlaces con tráfico por debajo del límite. Ajustar normalización solo con entrenamiento y dividir validación por familias entre calibración sigmoide y selección del umbral por F1 en ventanas todavía sin saturación. Conservar una prueba final independiente.
- **Evaluación.** Publicar prevalencia, precisión, sensibilidad, F1, matriz de confusión y falsas alarmas por cada 100 ventanas negativas para ambos métodos. Informar aparte los casos que aún no estaban saturados al pronosticar. No prometer mejoras. Si la referencia gana, mostrarla como opción predeterminada y conservar el experimento.
- **Entrega.** Exportar JSON con versión, nombres y orden de atributos, árboles con índices y umbrales válidos (versión 3) o medias, escalas positivas y coeficientes (referencia histórica), intercepto, ganancia y desplazamiento de calibración, horizonte, ventana y umbral. En TypeScript aplicar los mismos cortes y calibración sigmoide. Comparar al menos 20 ejemplos con Python, error absoluto máximo de 0,00001. ONNX queda como alternativa para un modelo más complejo.
- **Interfaz.** Mostrar «Reuniendo historial» hasta completar la ventana. Indicar «Referencia por umbral» si falta el modelo. Registrar predicciones sin reescribirlas y marcarlas como cumplidas, fallidas o no evaluables al vencer el horizonte.

**Escenario Hora pico.** Un único camino de 100 Mbps. Para cada segundo entero de 0 a 39, fijar demanda en `40 + 2t` Mbps. Luego mantener 118 Mbps. Primera ventana completa en t = 19. En t = 19 la etiqueta es negativa y en t = 20 es positiva porque la carga alcanza 100 Mbps en t = 30. Estos son valores de etiqueta, no predicciones exigidas al modelo.

## 7. Casos de aceptación

| ID | Acción | Resultado comprobable |
|---|---|---|
| N-01 | Abrir el JSON de referencia | Ruta a-b-d, 10 ms de ida, 80 Mbps entregados, 0 sin atender. |
| N-02 | Cortar ab | Ruta a-c-d, 24 ms, 50 Mbps entregados y 30 sin atender. En ac la carga es 160 % y la utilización 100 %. |
| N-03 | Con ab caído, duplicar ac en la vista previa | Entrega de 80 Mbps frente a 50. La sesión sigue igual hasta aplicar. Restaurar ab recupera la ruta de 10 ms. |
| N-04 | Cortar ab y ac | Sin ruta, 0 entregados, 80 sin atender, retardo no disponible. |
| N-05 | Dos flujos de 60 y 40 Mbps comparten un único enlace de 50 | Entrega de 30 y 20. Un tercer flujo inverso de 50 recibe 50 completos. |
| N-06 | Dos rutas de igual retardo, luego demanda cero | Elegir a-b-d frente a a-c-d. Sin demanda no aparecen divisiones inválidas. |
| N-07 | Exportar, recargar e importar. Probar también una referencia inexistente | Misma secuencia de métricas con el archivo válido. El inválido conserva la sesión y señala el campo. |
| N-08 | Ejecutar Hora pico y eliminar el modelo en otra prueba | Etiquetas límite correctas, paridad verificada y simulación funcional en modo de referencia. |
| N-09 | Simular la caída individual de ac tras cortar ab | Identificar el aislamiento de f1. Terminar el análisis sin modificar la red. |
| N-10 | Abrir desde una subruta en 390 y 1440 px | Se puede cortar, inspeccionar y restaurar sin desborde ni solicitudes externas. |
| N-11 | Ping de Sucursal a Centro de datos, cortar ab y después ac | Respuesta en 20 ms, luego 48 ms con saturación y finalmente sin respuesta. Restaurar ab recupera 20 ms sin avanzar el reloj. |
| N-12 | Ampliar el mapa, ajustar la vista y salir | Conservar la topología en escritorio y móvil, también sin API nativa. |
| N-13 | Dos redes con IPv4. Quitar la ruta del Router B y probar PC a Servidor | 14 ms antes, falla de vuelta en B, ruta 192.168.1.0/24 vía 10.0.0.1 verificada. El modo simple responde y no altera las IP. |
| N-14 | Gateway incorrecto o IP duplicada | Marcar el equipo, proponer una reparación comprobada si existe, guardar y poder deshacer. |
| N-15 | Abrir sin sesión y con sesión guardada | Lienzo vacío y ejemplos al comenzar. Recuperación de la red guardada al volver. |
| N-16 | Probar IA en una red propia o importada | Se conserva la topología y se contrasta el riesgo en el sentido correspondiente al cabo de 10 s. |
| N-17 | Quitar la ruta de A con la demanda PC → Servidor | 40 Mbps hasta A, cero en el resto, diagnóstico y reparación que recupera 40 Mbps a 7 ms. Quitar solo el retorno de B conserva el envío. |
| N-18 | Probar IA en Red de oficina | Separar carga actual del riesgo a 10 s. La alerta sigue activa entre 20 y 25 s con el modelo publicado. |
| N-19 | Comparar el modelo anterior congelado, el nuevo y la regla en las mismas redes y en redes nuevas | Medir alertas tempranas, falsas alarmas, calibración y segundos de anticipación. Mostrar el margen al comprobar una alerta anterior al primer cruce. |
| N-20 | Abrir Estudio audiovisual y Biblioteca IPv4 desde la app | A los 20 s ambas tienen 81 % de carga. Avisar del crecimiento solo en el estudio. La simulación programada muestra el cruce en 30 s y conserva el reloj en 20 s. |
| N-21 | Probar solución desde el aviso de Red de oficina a los 20 s | El mapa señala Router principal → Switch A. En 21–30 s, 200 Mbps reduce el pico del 120 % al 60 % y evita 6 s de saturación. Con 120 Mbps persiste el límite. Con 150 Mbps el pico es 80 %. Aplicar y deshacer conserva el reloj. |
| N-22 | Abrir Tienda · Black Friday y probar la IA a los 20 s | En el pico de 25 s la red entrega 100 de 120 Mbps. Ampliar a 200 Mbps y desviar por Respaldo entregan 120 Mbps, con 5 y 8 ms de ida respectivamente. Probar conserva el reloj. Aplicar, deshacer y recargar reproducen el camino elegido. |
| N-23 | Usar Simular tráfico en una red propia | Crear o editar un perfil de 60, 95, 120 y 60 Mbps a los 0, 15, 25 y 45 s. Permitir modificar valores antes de guardar. |
| N-24 | Configurar usuarios y compras en Tienda · Black Friday o una red propia | Con 1.000 usuarios, páginas de 250 kB cada 20 s y 10 compras/s de 250 kB extra, generar un pico de 120 Mbps. En la tienda, límite de 799 usuarios, 800 satura y el desvío de los 20 s admite 1.299 durante el pico. Recuperar los ajustes al recargar. |
| N-25 | Simular tráfico con una actividad y 10 usuarios | Picos de 1, 50, 12 y 100 Mbps según el perfil. Con 100 Mbps libres, streaming admite 19 usuarios y 20 satura la ruta. Conservar la actividad al recargar y los datos personalizados al alternar en el editor. |
| N-26 | En Red de oficina, combinar 20 usuarios web, 10 de streaming, 10 de videollamadas y 2 de descargas en Usuarios → Servidor web | Una sola demanda de 84 Mbps en el pico. Con otros 20 Mbps, Router principal → Switch A llega a 104 de 100 Mbps. Con una descarga baja a 94. Conservar los grupos al recargar y contrastar el pronóstico con Probar IA. |

## 8. Plan de desarrollo y salida

| Hito | Trabajo que debe quedar utilizable | Evidencia mínima |
|---|---|---|
| N0 | Base Vite, tipos, validación, escenario y pruebas | JSON válido e inválido cubiertos. |
| N1 | Motor y primer recorrido visual de falla y recuperación | N-01 a N-06 con cálculo real. |
| N2 | Editor, reloj, eventos, historial y persistencia | N-07 y reproducción idéntica a 1× y 5×. |
| N3 | Alternativas, comparación y análisis de fallas | N-03 y N-09 desde la interfaz. MVP utilizable. |
| N4 | Dataset, entrenamiento, comparación y predictor | N-08, informe y artefacto reproducible. |
| N5 | Accesibilidad, pruebas de navegador, README y configuración de Pages | N-10 y controles de regresión completos. |

**Primera tarea sugerida para Codex.** Implementá N0 y N1. Usá el JSON de referencia, las pruebas N-01 a N-06 y una pantalla que permita cortar y restaurar ab. Mostrame cómo comprobar los resultados. Reservá el entrenamiento para N4.

## 9. Referencias para la implementación

- [React Flow · editor de nodos y enlaces](https://reactflow.dev/learn)
- [Scikit-learn · regresión logística](https://scikit-learn.org/stable/modules/generated/sklearn.linear_model.LogisticRegression.html)
- [Vite · compilación y despliegue con GitHub Pages](https://vite.dev/guide/static-deploy.html#github-pages)
- [GitHub Pages · alcance del alojamiento estático](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)

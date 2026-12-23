# Network AI

[**Abrir el laboratorio en GitHub Pages**](https://sebastefanelli.github.io/network-ai/)

Laboratorio interactivo en español para explorar qué ocurre cuando falla una ruta. El visitante puede usar la demo sin cuenta ni instalación. El navegador procesa una red ficticia. Todos los recursos de la aplicación se sirven desde el sitio.

## Primeros pasos

La primera visita ofrece un lienzo vacío y siete escenarios guiados. Si ya hay una red guardada en el navegador, se recupera con su tiempo y sus eventos. Abrí **Funciones** para consultar los recorridos.

- **Probar IA** trabaja sobre la red abierta, incluso si la importaste o la creaste desde cero. Necesitás un cable y una demanda de tráfico. Si no hay demandas se abre el formulario para crear una. Guardala y pulsá el botón de nuevo. El reloj avanza a 5× desde el instante actual. En una red recién abierta se detiene a los 20 s.
- **Comprobar en 10 s** avanza hasta el final del horizonte y contrasta el pronóstico del mismo sentido del enlace con lo observado. Si se modifica la ruta o capacidad, la predicción puede quedar sin evaluar. El modelo combina árboles de decisión y calibra el riesgo con regresión logística sobre tráfico sintético. Los diagnósticos de IPv4 y de cortes usan reglas.
- **Cortar** está junto a Cable. Tocá cualquier cable o elegilo en la lista para cortarlo. Sobre un enlace caído, la misma herramienta restaura la conexión. Escape cancela la operación.
- **Ver pronóstico de mi red** muestra el análisis del enlace elegido. Reproducí la simulación para reunir 20 muestras consecutivas. El modelo se ejecuta en el navegador.
- **Armar una red**. Elegí **Escenarios → Nueva red vacía**. Arrastrá un cliente y un servidor al mapa o elegí cada equipo y tocá dónde ubicarlo. Para usar el teclado, elegí el equipo y pulsá **Configurar**. Seleccioná **Cable**, tocá los dos equipos y guardá el enlace. Con **Demandas** indicá cuántos Mbps enviar.
- **Modo noche**. Pulsá la luna junto a la ayuda. El sol vuelve al modo claro. La interfaz toma el tema inicial del sistema y recuerda tu elección en el navegador si tiene almacenamiento disponible.

## Simular tráfico según la actividad

En **Demandas**, elegí un recorrido guardado o creá uno con origen y destino. La lista muestra los nombres de los equipos y su perfil guardado. **Mbps manuales** indica que el escenario ya trae valores de tráfico sin una actividad asignada. Pulsá **Simular tráfico → Tipo de actividad** para calcular los Mbps por usuario. Al guardar se reemplaza el perfil de ese recorrido. Con una actividad, la app también muestra el máximo de usuarios que admite la ruta.

### Probar varias actividades en una demanda

1. Abrí **Red de oficina → Demandas** y elegí **Usuarios → Servidor web · Mbps manuales**.
2. Pulsá **Simular tráfico** y en **Tipo de actividad** elegí **Combinar actividades**. Ingresá 20 en navegación web, 10 en streaming, 10 en videollamadas y 2 en descargas. Si alguien hace dos cosas a la vez, contalo en ambas filas. Se suma el consumo de cada uso.
3. El pico suma 2 + 50 + 12 + 20 = **84 Mbps**. En **Router principal → Switch A** hay otros 20 Mbps. El enlace de 100 Mbps recibe 104 Mbps a los 25 s. Cambiá a una descarga y el total del enlace baja a 94 Mbps.
4. Volvé a dos descargas y guardá. Pulsá **Probar IA** para ver la alerta en el mapa y compararla con el resultado. Podés volver a editar en **Diagnóstico en vivo → Ajustar tráfico**.

El editor simula una copia de toda la red de 25 a 44 s. Muestra el tramo más cargado, los demás que se saturan y las demandas sin ruta. Por separado, el pronóstico de la IA usa el historial hasta los 20 s para estimar el riesgo del 21 al 30. Puede equivocarse. La vista previa conserva el reloj y la configuración hasta que guardes.

| Actividad | Referencia por usuario | Pico con 10 usuarios | Supuesto |
|---|---:|---:|---|
| Navegación web | 0,1 Mbps | 1 Mbps | Una página de 250 kB cada 20 s |
| Streaming | 5 Mbps | 50 Mbps | Video Full HD según la [velocidad recomendada por Netflix](https://help.netflix.com/es/node/306) |
| Videollamadas | 1,2 Mbps | 12 Mbps | Llamada individual HD 720p según los [requisitos de Zoom](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0066166) |
| Descargas | 10 Mbps | 100 Mbps | Un archivo de 75 MB por minuto |

Son estimaciones para el sentido seleccionado. La calidad del video, la compresión y los hábitos de uso cambian el consumo real. Para descargas o streaming, elegí el servidor como origen y los clientes como destino. Para simular ambas direcciones de una videollamada, creá una segunda demanda en sentido inverso. El pico dura de 25 a 44 s. El 100 % ya cuenta como saturación.

## Probar la tienda y elegir una ruta

Elegí **Tienda · Black Friday → Probar IA**. A los 20 s, tocá **Riesgo IA** o **Probar solución**. El mapa del comparador muestra por dónde pasaría el tráfico en el pico de los 25 s. Alterná entre las tres opciones sin avanzar el reloj.

| Opción | Entrega a los 25 s | Ida | Decisión |
|---|---:|---:|---|
| Actual | 100 de 120 Mbps | 5 ms | Quedan 20 Mbps sin atender. |
| Ampliar a 200 Mbps | 120 de 120 Mbps | 5 ms | Conservás la ruta más rápida. |
| Desviar por Respaldo | 120 de 120 Mbps | 8 ms | Usás los cables existentes. |

Pulsá **Aplicar desvío** y reproducí la simulación para ver los paquetes por Respaldo. El enlace original queda disponible. Si el desvío falla, el simulador vuelve a intentar la ruta habitual. **Deshacer** recupera la situación anterior. El cambio queda registrado en Eventos y se conserva al exportar y recargar.

### ¿Cuántos usuarios aguanta la tienda?

En **Diagnóstico en vivo → Ajustar usuarios y compras** la tienda usa **Personalizado**. Ingresá los usuarios simultáneos y las compras por segundo previstos en el pico. En **Consumo por usuario y compra** podés ajustar los tamaños y el intervalo entre páginas. En cualquier otra red, elegí **Personalizado** para definir las operaciones adicionales por segundo. Los cuatro perfiles de actividad calculan el pico solo a partir de los usuarios, sin agregar operaciones.

- **Navegación**. Con 1.000 usuarios que cargan una página de 250 kB cada 20 s, la demanda es de 100 Mbps.
- **Compras**. A 10 compras/s con 250 kB adicionales por compra se suman 20 Mbps. Contá solo el tráfico extra para evitar duplicar el de navegación.
- **Pico**. Los 120 Mbps resultantes superan los 100 Mbps del enlace principal. Con la misma tasa de compras, **799 usuarios** consumen 99,9 Mbps. El usuario 800 alcanza el 100 % de carga. Pulsá **Probar con 799 usuarios** para previsualizar ese máximo. Guardá y reproducí para verificar la carga. En el ejemplo original, al aplicar el desvío el máximo durante el pico sube a 1.299 usuarios.

Se convierten kB/s decimales a Mbps multiplicando por 8 y dividiendo por 1.000. El simulador busca el máximo entero que mantiene cada tramo de esa ruta por debajo del 100 % durante los segundos 25 a 44, con las compras y demás demandas fijas. El cálculo incluye los eventos y las rutas configuradas. Es un límite de ancho de banda estimado para esa demanda en ese intervalo. Para contar con margen ante ráfagas, elegí un valor menor. El modelo de IA estima por separado el riesgo de saturación con el historial de tráfico. Los servidores, la CPU, la base de datos y los pagos reales quedan fuera de la simulación.

El día se comprime en segundos. La demanda es la mitad del pico al comienzo, sube a 95/120 del pico a los 15 s, alcanza el máximo a los 25 s y vuelve a la mitad a los 45 s. Se conservan los ajustes al guardar y exportar. **Editar Mbps manualmente** permite cambiar tiempos y velocidades, y al guardar en ese modo se desvincula la calculadora.

**Cómo se elige el desvío.** La IA avisa y el simulador prueba en una copia los 10 s programados. Considera el camino más rápido que evita el enlace para cada demanda del pico y grupos acumulados de mayor a menor demanda. Es una búsqueda acotada, sin dividir flujos ni explorar todas las combinaciones. En Avanzado conserva las rutas IPv4 configuradas y solo usa caminos compatibles. Comprueba si el desvío deja margen, perjudica otro envío o traslada la saturación. Prioriza el caudal entregado y compara el retardo medio ponderado en caso de empate. Si ambas opciones funcionan, podés elegir entre usar la capacidad existente y reducir la demora. Cambios posteriores al intervalo pueden alterar el resultado.

## Probar dos redes con la misma carga

Desde el inicio o **Escenarios**, elegí **Estudio audiovisual** y pulsá **Probar IA**. A los 20 s, Edición y Cámaras suman 162 de 200 Mbps hacia Archivo. La carga es del 81 % y está subiendo. El modelo estima 90,35 % de riesgo. Abrí **Ver pronóstico de mi red → Simular el tráfico programado** para consultar el primer cruce a los 30 s sin avanzar el reloj. Volvé a **Comprobar en 10 s** para ver los 202 Mbps solicitados.

Repetí con **Biblioteca IPv4**. La carga de Router hacia Catálogo es estable en 81 de 100 Mbps. El riesgo estimado es 5,02 % y no hay saturación. Podés editar las dos topologías.

La IA estima probabilidades con el historial disponible. La simulación programada ejecuta los diez pasos siguientes en un worker aparte y utiliza los perfiles y eventos futuros del escenario. Su resultado es exacto para ese programa mientras no se modifique. Si dos programas tienen el mismo pasado y futuros distintos, la IA da el mismo pronóstico y las simulaciones pueden divergir.

## Cómo leer Red de oficina

De 20 a 24 s se piden 95 de 100 Mbps en Router principal → Switch A. El riesgo a diez segundos varía entre 48,88 % y 95,74 % al cambiar las observaciones recientes. La alerta permanece activa por encima del umbral del 35,24 %. A los 25 s se piden 120 Mbps, se transmiten 100 y el riesgo futuro sube al 99,07 %. Pulsá **Comprobar en 10 s** para ver los 5 s de anticipación del aviso emitido en 20 s.

## Probar IPv4 en un minuto

1. Abrí **Escenarios → Dos redes con IPv4**. El modo **Avanzado** ya está seleccionado. En **Ping**, elegí **PC** y **Servidor**. Pulsá **Enviar ping** para ver 14 ms de ida y vuelta.
2. Abrí **Configurar IP**, elegí **Router B**, pulsá **Quitar ruta 1** y **Guardar IPv4**. Volvé a enviar el ping. El servidor recibe la solicitud, pero su respuesta se detiene en Router B.
3. El asistente marca el equipo, explica qué red falta y prueba en una copia la ruta hacia `192.168.1.0/24` por `10.0.0.1`. Podés **Aplicar sugerencia** o cargar la ruta manualmente. Repetí el ping y comprobá los 14 ms. **Deshacer** recupera el estado anterior.
4. Probá **Simple** mientras falta la ruta. Hay respuesta porque ese modo comprueba los cables sin consultar la configuración. Al volver a **Avanzado** se conservan los datos. El modo y las IP viajan con el JSON y se guardan localmente.

### Configurar tu propia red

Conectá los equipos, elegí **Avanzado → Configurar IP** y guardá cada equipo por separado. Podés escribir la máscara como `255.255.255.0`, `24` o `/24`. Este es el ejemplo incluido.

| Equipo | Dirección y máscara | Gateway o ruta estática |
|---|---|---|
| PC | 192.168.1.10/24 | 192.168.1.1 |
| Router A | Hacia PC 192.168.1.1/24 · hacia B 10.0.0.1/30 | 192.168.2.0/24 vía 10.0.0.2 |
| Router B | Hacia A 10.0.0.2/30 · hacia Servidor 192.168.2.1/24 | 192.168.1.0/24 vía 10.0.0.1 |
| Servidor | 192.168.2.10/24 | 192.168.2.1 |

Cada cliente o servidor usa una dirección. Cada router tiene una interfaz por cable. Un switch extiende la LAN y no se puede elegir como extremo IPv4. En la misma LAN podés dejar vacío el gateway. Usá IP únicas en el laboratorio, prefijos de interfaz /1 a /30 y rutas /0 a /32. La ruta por defecto se ingresa como red 0.0.0.0 y máscara /0. Se usa el prefijo más largo y se prefiere la red conectada en un empate. El siguiente salto debe ser vecino directo.

**Ver dónde se detiene el tráfico.** En Dos redes con IPv4, quitá la ruta del Router A y guardá. Pulsá **Reproducir**. Los 40 Mbps llegan hasta A. El signo de exclamación indica el último equipo alcanzado. El servidor recibe 0 Mbps. Revisá **Diagnóstico en vivo** y aplicá la corrección de la ruta 192.168.2.0/24 vía 10.0.0.2. El envío recupera 40 Mbps y 7 ms de ida. Podés deshacerlo.

**Alcance.** En Avanzado, las demandas comprueban la ida y el ping comprueba también el regreso. Para simular respuestas con caudal, creá otra demanda en sentido contrario. Si un router es destino de una demanda se usa su primera interfaz configurada. Un envío bloqueado consume capacidad hasta el último salto válido. Solo el caudal que llega al destino se suma al total entregado. El asistente usa reglas IPv4, busca una corrección de un equipo y muestra el efecto en las demás demandas en ese instante. El modelo entrenado estima congestión con las cargas simuladas. No se emulan ARP, ICMP real, NAT, VLAN ni protocolos dinámicos.

## Hacer un ping simulado en modo simple

Activá **Ping** en el mapa. Tocá dos dispositivos o elegilos en **Origen** y **Destino**. Pulsá **Enviar ping**. La flecha violeta representa la ida y la verde la respuesta. **Ver resultado** salta la animación. Con movimiento reducido se muestra el resultado directamente. Desactivá **Ping** para volver al editor. **Pantalla completa** amplía el mapa y **Ajustar a pantalla** vuelve a encuadrar los equipos.

En **Sucursal con respaldo**, probá de Sucursal a Centro de datos. La respuesta tarda 20 ms simulados. Cortá el enlace principal y repetí la prueba. El respaldo responde en 48 ms aunque solo entrega 50 de los 80 Mbps solicitados. Cortá también el enlace ac y volvé a probar. El diagnóstico propone reparar ab y calcula el efecto en una copia. Revisá ese enlace y restauralo para recuperar la conexión.

El ping comprueba rutas del grafo con el reloj detenido, incluso sin demandas. Suma retardos de ida y vuelta sin colas, configuración IP, ICMP ni tráfico real. La animación está ralentizada. El diagnóstico identifica equipos apagados y cables caídos en una posible ruta de reparación. Si faltan conexiones, sugiere cómo unir los equipos. La IA estima congestión en los tramos recorridos con tráfico e historial suficiente.

## Seguir los paquetes y entender un desvío

En **Sucursal con respaldo**, pulsá **Reproducir** y después **Cortar** junto a Cable y elegí **Sucursal ↔ Principal**. Los sobres pasan de Principal a Respaldo. **Último cambio de ruta** compara el recorrido, la entrega y el retardo en el instante del cambio. Si falla también el respaldo, el flujo sin conexión deja de enviar sobres. Restaurá el enlace para ver la recuperación.

- **Movimiento**. Los sobres ilustran la dirección del caudal entregado en cada cable. La simulación calcula Mbps por segundo lógico. La animación usa un ritmo legible y una cantidad limitada de símbolos, sin simular paquetes individuales ni tiempos reales de tránsito.
- **Tiempo**. El corte en marcha mantiene el reloj y la parada programada. Abrir el inspector pausa el reloj. Cortar o restaurar desde ese panel recupera el ritmo previo. Con el reloj detenido, el cambio de ruta tiene una breve vista previa. **Paquetes** oculta los sobres y el ajuste de movimiento reducido conserva las flechas estáticas.
- **Diagnóstico en vivo**. El simulador informa de inmediato el corte y la carga observada. El modelo estima la probabilidad de saturación para los próximos diez segundos. Reúne veinte muestras consecutivas por sentido y descarta el historial afectado por cambios de ruta. El panel destaca la mayor probabilidad entre los sentidos con tráfico evaluables. El modelo no predice el corte del cable.

## Probar la red de oficina

La pregunta de esta prueba es si los usuarios internos y las visitas desde Internet pueden acceder al servidor web al mismo tiempo. Elegí **Red de oficina**. El diagnóstico se actualiza junto al mapa o debajo en el celular.

1. Pulsá **Probar IA**. A los 20 s, las visitas externas piden 20 Mbps y las internas 75 Mbps. La carga actual es 95 % y la probabilidad estimada de saturación para los próximos 10 s es 48,88 %. Tocá **Riesgo IA** en el cable violeta entre Router principal y Switch A o **Probar solución** en el diagnóstico.
   - La IA estima el riesgo con el historial. Al abrir la prueba, el simulador usa el tráfico y los eventos programados de 21 a 30 s en dos copias. Sin cambios, el cable se satura durante 6 s. Al duplicar la capacidad a 200 Mbps, el pico baja del 120 % al 60 % y la red entrega hasta 20 Mbps más. Abrí **Ver cada segundo** para comparar.
   - En **Probar otra capacidad**, 120 Mbps todavía llega al límite y 150 Mbps deja el pico en 80 %. Podés aplicar una mejora comprobada y usar **Deshacer**. El resultado depende del programa de esos 10 s y puede cambiar si editás la red.
2. Para comprobar la predicción, cerrá sin aplicar. Pulsá **Comprobar en 10 s**. A los 25 s el enlace recibe 120 Mbps y admite 100. Al terminar se entregan 155 de 175 Mbps en la red. El registro del pronóstico permite contrastar el aviso de los 20 s.
3. Elegí **Comparar mejora** y revisá la ampliación a 200 Mbps. Al pulsar **Aplicar** la entrega sube a 175 Mbps. Podés deshacer el cambio.
4. Para probar el respaldo, reiniciá y cortá el enlace del router a Switch A. El tráfico web pasa por Switch B y el cable entre switches. Revisá la ruta en la tabla de flujos.

### Construirla a mano

En **Escenarios → Nueva red vacía**, usá dos clientes para representar Internet y Usuarios, un router, dos switches y tres servidores. Tocá cada equipo para cambiarle el nombre. **Cable** une dos equipos. Estas capacidades y retardos son supuestos editables. Los cables son bidireccionales, con capacidad independiente en cada sentido.

| Cable | Capacidad | Retardo de ida |
|---|---:|---:|
| Internet ↔ Router principal | 200 Mbps | 10 ms |
| Router principal ↔ Switch A | 100 Mbps | 2 ms |
| Router principal ↔ Switch B | 200 Mbps | 2 ms |
| Switch A ↔ Switch B | 80 Mbps | 8 ms |
| Switch A ↔ Servidor web y Switch A ↔ Base de datos | 200 Mbps cada uno | 1 ms |
| Switch B ↔ Usuarios y Switch B ↔ Servidor de archivos | 200 Mbps cada uno | 1 ms |

En **Demandas** agregá Internet → Servidor web a 20 Mbps, Servidor web → Base de datos a 25 Mbps y Usuarios → Servidor de archivos a 30 Mbps. Para Usuarios → Servidor web ingresá 40 Mbps en 0 s y usá **Agregar punto** para pasar a 75 Mbps en 15 s y 100 Mbps en 25 s. El respaldo demora 8 ms frente a los 4 ms por el router, por eso queda inicialmente libre.

Para una red más simple, uní dos equipos con 100 Mbps y elegí **Usar pico de ejemplo** al crear la demanda. El monitor sigue los dos sentidos de cada enlace cada segundo simulado. El color violeta indica riesgo estimado o aviso por umbral, el naranja indica saturación observada y el rojo indica una caída. La IA estima congestión con datos sintéticos. Las soluciones se calculan con el simulador en copias. No se inspeccionan dispositivos reales.

## Demo de 60 segundos

1. **0–15 s**. Abrí «Sucursal con respaldo». Pulsá **Reproducir** y seguí los sobres por Principal. La demanda de la sucursal es de 80 Mbps.
2. **15–30 s**. Pulsá **Cortar** junto a Cable y elegí **Sucursal ↔ Principal**. El tráfico pasa a Respaldo. Compará el caudal y el retardo de ida.
3. **30–45 s**. Pulsá **Ver cuello de botella**. En el sentido Sucursal → Respaldo se ofrecen 80 Mbps a un enlace de 50. La carga es 80/50 = 160 % y la utilización 50/50 = 100 %. En el sentido contrario no hay demanda. Cerrá con Escape o la cruz.
4. **45–60 s**. Abrí **Comparar mejora**. Revisá la ampliación de ac de 50 a 100 Mbps y pulsá **Aplicar**. Recuperás los 80 Mbps con 24 ms de retardo. Usá **Deshacer** y después **Cortar → Restaurar · Sucursal ↔ Principal** para volver a 10 ms.

El reloj empieza en pausa. Si ya habías trabajado en otra red, elegí **Escenarios → Sucursal con respaldo** antes de iniciar la demo. Los tiempos anteriores son una guía para el visitante. Para inspeccionar con teclado, recorré los botones con Tab y activalos con Enter. Las etiquetas del mapa indican capacidad y retardo.

## Usar el laboratorio con teclado

Abrí **Funciones** junto al selector de escenario para consultar los recorridos. La guía pausa el reloj. Cerrala con Escape y usá **Reproducir** para continuar.

- Desde el inicio, pulsá Tab para elegir **Ir al laboratorio**, **Ir al resumen** o **Ir a los enlaces**. Con Enter saltás a esa sección. Shift + Tab retrocede.
- En la lista de enlaces, abrí **ab** con Enter. Recorré el inspector con Tab y activá el corte. El foco vuelve a la fila para que puedas abrirla y restaurar el enlace.
- En **Equipos**, modificá X e Y para mover un nodo. En **Conectar**, elegí ambos extremos sin arrastrar.

## Comparar mejoras y probar fallas

El análisis pausa el reloj y toma el estado del segundo actual. La vista previa se calcula en una copia. Cerrá el panel con Escape o la cruz para volver sin registrar cambios. La reproducción se reanuda con **Reproducir**.

- **Mejoras (N-03)**. Cuando hay demanda sin atender, **Comparar mejora** evalúa por separado reparar cada enlace caído y duplicar la capacidad de cada enlace saturado en cualquier sentido. Omite duplicaciones que superarían 100 000 Mbps y descarta opciones que no aumentan la entrega total. Se ordenan por Mbps recuperados, menor retardo medio ponderado por caudal entregado y finalmente ID. Si ningún flujo recibe tráfico, el retardo medio se muestra como una raya.
- **En la sucursal**, tanto reparar ab como ampliar ac recuperan 30 Mbps. La reparación figura primera por sus 10 ms. La vista previa abre la ampliación de ac para estudiar cómo mantener el servicio con ab caído. Revisá el impacto por flujo antes de aplicar. Un aumento de la entrega total puede reducir la de otro flujo. **Aplicar** registra un único evento en ese segundo, conservando los eventos futuros.
- **Rutas alternativas**. Desde **Analizar red**, elegí un flujo. Se excluye cada enlace de su ruta por separado y se agrupan los caminos idénticos. Cuando varias exclusiones producen el mismo camino, las métricas corresponden al primer enlace indicado. En la sucursal intacta, excluir ab o bd descubre el mismo respaldo. Para usarlo con la principal operativa habría que modificar la política de enrutamiento. Esta vista es de consulta.
- **Fallas (N-09)**. Pulsá **Analizar fallas** en la lista de enlaces o elegí **Fallas** dentro del panel. En la red intacta, perder ab reduce la entrega en 30 Mbps sin aislar a f1. Cortá ab y repetí el análisis. Ahora perder ac aislaría a f1, con 80 Mbps de demanda afectada, aunque antes del segundo corte solo recibía 50 Mbps. Se prueban equipos activos, incluidos los extremos, y enlaces operativos. Los flujos ya aislados se excluyen del recuento.

El [worker de análisis](src/worker/analysis.ts) ejecuta a pedido las [recomendaciones](src/engine/recommendations.ts) y las [pruebas de resiliencia](src/engine/resilience.ts) con el mismo motor de la simulación. Cada consulta se cancela al cambiar de vista o cerrar el panel. No se prueban combinaciones de fallas simultáneas ni se estima su probabilidad.

## Pronosticar en «Hora pico» · N-08

1. Elegí **Escenarios → Hora pico**, velocidad **5×** y **Reproducir**. La ruta tiene 100 Mbps de capacidad y 10 ms de ida. La demanda inicial de 40 Mbps aumenta 2 Mbps cada segundo hasta 118 Mbps y luego se mantiene.
2. La primera ventana reúne los segundos 0 a 19. En 19 s el horizonte de 20 a 29 s no contiene saturación. En 20 s el horizonte de 21 a 30 s sí la contiene. La primera saturación ocurre en 30 s.
3. Pausá al llegar a 30 s y abrí **Registro de pronósticos**. Compará los resultados de 19 y 20 s. Con el artefacto incluido, a los 20 s el modelo estima 81,19 % y alerta con diez segundos de margen. La referencia alerta al observar 80 % de carga y acierta. Cambiá de método para contrastarlos.
4. Seleccioná el sentido inverso para ver su historial independiente. Abrí **Resultados en datos sintéticos** para consultar ambos métodos con y sin saturación inicial.

El navegador registra ambas decisiones por sentido durante la corrida. Solo se completa el resultado cuando vence el horizonte. Un cambio de ruta, estado o capacidad interrumpe la ventana y vuelve no evaluables los pronósticos afectados. Los pronósticos sin horizonte completo se cierran como no evaluables al terminar. La bitácora queda en memoria y se inicia otra al reiniciar, reproducir desde cero, cambiar de escenario, editar la estructura o recargar. El JSON del escenario conserva los eventos que permiten repetir la prueba.

Si el artefacto está ausente o es incompatible, sigue disponible **Referencia por umbral**. Para ejecutar el control de paridad, usá `npm run test:parity`. Consultá [el informe de entrenamiento y la guía de reproducción](ml/README.md) para regenerar los datos y los artefactos.

## Editar y reproducir una red

- **Escenarios** permite recuperar el ejemplo o empezar una red vacía. Los cambios de escenario se pueden deshacer. Exportá cualquier escenario que quieras conservar por separado.
- **Equipos** permite elegir un equipo, renombrarlo, apagarlo, cambiar su tipo o moverlo con X e Y. También podés seleccionarlo en el mapa o arrastrarlo en pausa. La paleta agrega clientes, servidores, routers y switches.
- **Conectar** permite elegir dos equipos y definir capacidad por sentido en Mbps y retardo de ida en ms. Podés inspeccionar un enlace desde el mapa o la lista y editar sus parámetros. Si un equipo está apagado, encendelo antes de operar el enlace.
- **Demandas** permite definir varios flujos. Cada perfil comienza en 0 s. Agregá puntos con segundos crecientes hasta 599. Para editar uno existente, usá el selector o la tabla de rutas.
- **Reproducir** avanza a 1× o 5×. También podés avanzar de a un segundo. El control bajo la gráfica consulta demanda y entrega de los últimos 120 pasos sin alterar la simulación. El reloj termina en 599 s.
- Abrir el editor o el inspector pausa la reproducción. Cambiar la estructura, los perfiles o el retardo reinicia el historial tras un aviso. Se conservan los eventos compatibles. Eliminar un equipo enumera los enlaces, demandas y eventos asociados. **Deshacer** recupera la operación completa, con un máximo de diez cambios en la sesión abierta.

### Repetir una falla y probar N-07

1. En el ejemplo avanzá a 1 s y cortá el principal. Abrí **Ver cuello de botella → Editar enlace** y cambiá la capacidad de ac a 70 Mbps. La entrega pasa de 50 a 70 Mbps.
2. Exportá el JSON. Esperá **Guardado local** y recargá la página. La última sesión se abre en pausa en 1 s. El historial de la gráfica se vuelve a reunir desde ese instante.
3. Importá el archivo. Se abre en 0 s con 80 Mbps. Avanzá un segundo para observar los 70 Mbps. Los eventos del mismo segundo respetan el orden de inserción.
4. Para comprobar el rechazo de datos inválidos, cambiá en una copia el campo a del primer enlace por un ID inexistente. La aplicación indica el campo afectado y conserva la sesión.

**Reproducir desde 0** conserva la secuencia de eventos. **Reiniciar** vuelve a la base editada sin los eventos. Los cortes, reparaciones y ajustes de capacidad se aplican al segundo lógico actual. Si también cambiás el retardo, la nueva corrida empieza en cero y reproduce el ajuste de capacidad en el segundo registrado.

El [worker](src/worker/clock.ts) separa el ritmo de reproducción del tiempo lógico. Cada comando recibe un identificador de corrida para descartar respuestas antiguas. [IndexedDB](src/domain/storage.ts) guarda la última base, sus eventos y el segundo actual en el navegador. El JSON intercambiable contiene la base y los eventos. Tiene un límite de 2 MiB. Si el almacenamiento local falla, el laboratorio funciona en memoria y permite exportar.

## Ejecución local

Con Node 24 (ver [.nvmrc](.nvmrc)) y npm, ejecutá desde la raíz del proyecto

```sh
npm ci
npm run dev
```

Abrí [la demo local](http://localhost:5173/network-ai/). Para verificar y servir la compilación de producción

```sh
npm run check
npm run test:parity
npm run build
npx playwright install chromium
npm run test:e2e
npm run preview
```

La [vista previa](http://127.0.0.1:4173/network-ai/) requiere un servidor HTTP. Dejá libre el puerto 4173 para que Playwright inicie su propio servidor. El comando check ejecuta ESLint, TypeScript estricto y Vitest.

### Verificar la entrega · N-10

Playwright prueba Chromium a 390 y 1440 px. El [recorrido de la demo](tests/e2e/demo.spec.ts) comprueba recarga, corte, inspección y recuperación. Las [pruebas de entrega](tests/e2e/delivery.spec.ts) recargan los seis escenarios, comprueban que los recursos y los dos workers se sirvan desde la subruta y excluyen los datos de entrenamiento de `dist/`.

Las [pruebas de accesibilidad](tests/e2e/accessibility.spec.ts) incluyen axe, teclado, foco, movimiento reducido, un ancho de 320 px y ampliación al 200 % mediante CSS. Estas comprobaciones tienen alcance limitado. Queda pendiente probar con lectores de pantalla y dispositivos físicos.

## Caso reproducible y resultados

La interfaz y Vitest leen [el mismo escenario v1](src/scenarios/branch-backup.json). Vite lo incluye en la compilación como texto para validar la entrada antes de simular. Las pruebas del motor dieron estos valores.

| Condición | Ruta | Ida | Entrega | Sin atender |
|---|---|---:|---:|---:|
| Inicial o ab reparado | a → b → d | 10 ms | 80 Mbps | 0 Mbps |
| ab caído | a → c → d | 24 ms | 50 Mbps | 30 Mbps |
| ab caído y ac ampliado a 100 Mbps en copia | a → c → d | 24 ms | 80 Mbps | 0 Mbps |
| ab y ac caídos | Sin ruta | No disponible | 0 Mbps | 80 Mbps |

Las pruebas de navegador comprueban la vista previa, la aplicación, el deshacer y la conservación del JSON tras analizar fallas. En N-05, los flujos de 60 y 40 Mbps reciben 30 y 20 Mbps. El flujo inverso recibe sus 50 Mbps. N-06 comprueba el desempate por IDs y la demanda cero. Los recorridos de Chromium cubren recarga, zoom del mapa, falla, inspección, restauración y aislamiento a 390 y 1440 px, con movimiento reducido en móvil.

## Arquitectura y límites

- [Dominio](src/domain/scenario.ts) valida el JSON, sus referencias, límites y orden temporal. La versión 1 usa segundos enteros de 0 a 599. Los nombres e identificadores son cadenas no vacías y la semilla es entera.
- [Motor](src/engine/simulate.ts) reconstruye el estado en el segundo solicitado desde la base y los eventos en orden estable. Devuelve una instantánea congelada. [Dijkstra](src/engine/routing.ts) minimiza el retardo de ida sin considerar ocupación ni coordenadas. Con hasta 50 nodos se usa una búsqueda lineal del siguiente mínimo. Un nodo caído deja sus enlaces fuera de servicio.
- El reparto usa el factor más restrictivo del camino tras sumar toda la demanda por sentido. Una sola pasada puede dejar capacidad ociosa ante varios cuellos de botella. El tráfico sin atender incluye desconexión y falta de capacidad. Estos datos simulados no miden pérdida de paquetes, TCP, colas ni convergencia de protocolos.
- [Interfaz](src/features/Lab.tsx) presenta el grafo con React Flow, las métricas agregadas y la tabla de rutas por flujo. Las coordenadas se adaptan al ancho del mapa sin afectar el cálculo.

## Plan y viabilidad

| Hito | Entrega | Condición de salida |
|---|---|---|
| N0 · implementado | Vite, contratos y validación | Referencia válida y entradas inválidas probadas |
| N1 · implementado | Motor, mapa, inspector y recuperación | N-01 a N-06, con N-03 sobre una copia en el motor |
| N2 · implementado | Editor, worker con ID de corrida, historial de 120 pasos e IndexedDB | N-07, importación atómica y secuencias idénticas a 1× y 5× tras pausas y reinicios |
| N3 · MVP implementado | Comparador, aplicación reversible, alternativas y resiliencia | N-03 y N-09 desde la interfaz sin modificar la base durante la vista previa |
| N4 · implementado | Hora pico, datos sintéticos y entrenamiento fuera del navegador | N-08, informe independiente, paridad Python/TypeScript en al menos 20 ejemplos con error ≤ 0,00001 y referencia sin modelo |
| N5 · implementado localmente | Accesibilidad, regresión y configuración de Pages | N-10 en dos subrutas y navegación con teclado. Publicación manual desde Actions |

El caso de falla ya permite enseñar la diferencia entre conectividad y capacidad. Para evaluar su utilidad, pedir a visitantes nuevos que identifiquen el enlace limitante, cuantifiquen el déficit y propongan una recuperación en menos de dos minutos. Falta medirlo. La prueba de resiliencia cubre 170 retiros individuales en una red sintética con 50 nodos, 120 enlaces y 100 flujos. Queda pendiente medir la fluidez de la interfaz a 5× en dispositivos físicos con esa carga.

En 185.076 ventanas sintéticas de prueba, la versión 3 obtuvo F1 de 0,903 frente a 0,853 de la regresión anterior y 0,771 de la regla del 80 %. Entre los enlaces con tráfico aún sin saturación, la sensibilidad pasó de 53,04 % a 66,95 %. De 290 episodios, se anticiparon 252 frente a 254 antes. El número de avisos con al menos 5 s de margen pasó de 200 a 235. Consultá la [comparación completa](ml/README.md).

## Verificar la demo pública

Con la misma versión compilada en `dist/` y Chromium instalado, ejecutá la suite contra el sitio publicado. Cada prueba usa un contexto de navegador aislado.

```sh
PAGES_URL=https://sebastefanelli.github.io/network-ai/ npm run test:e2e -- --workers=3
```

## Publicación gratuita

[GitHub Pages admite repositorios públicos con GitHub Free](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). El costo previsto para esta demo dentro de los límites del servicio es USD 0. La aplicación no usa backend, claves, servicios de inferencia ni telemetría propia.

1. Subí el proyecto a un repositorio público de GitHub. El nombre sugerido es `network-ai`.
2. En **Settings → Pages**, elegí **GitHub Actions** como origen.
3. En **Actions → Verificar y publicar**, elegí **Run workflow** sobre la rama a publicar. Abrí la URL que devuelve el trabajo de publicación y recargala.

El [flujo](.github/workflows/verify.yml) valida cada push y pull request. Solo la ejecución manual puede publicar y sube únicamente `dist/` tras superar los controles. La base local es `/network-ai/`. En Actions se calcula con el nombre real del repositorio para sitios de proyecto. Para otro alojamiento estático, configurá `SITE_BASE` con la subruta entre barras antes de compilar y ejecutar Playwright.

Por ejemplo, si el repositorio se llama `networkAI`, conservá las mayúsculas en ambos comandos.

```sh
SITE_BASE=/networkAI/ npm run build
SITE_BASE=/networkAI/ npm run test:e2e -- --workers=3 delivery.spec.ts demo.spec.ts
```

Después del despliegue, el flujo compara la suma SHA-256 del HTML público con la de `dist/index.html`. Si falla ese paso, revisá la URL de Pages y la versión servida antes de repetir el despliegue. Para comprobar la interacción en la URL pública, repetí la demo de 60 segundos.

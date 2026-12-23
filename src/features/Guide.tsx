import { Dialog } from './Dialog'

export function Guide({ close }: { close: () => void }) {
  return (
    <Dialog title="Funciones del laboratorio" className="guide" close={close}>
      <h3>Seguir los paquetes</h3>
      <p>
        Reproducir pone el reloj en marcha. Los sobres indican por dónde y en qué sentido viajan los
        datos por cada cable. Su cantidad y velocidad son ilustrativas. Paquetes permite ocultarlos.
        Al cortar un cable en pausa, el mapa muestra el desvío unos segundos sin avanzar el reloj.
      </p>
      <h3>Hacer un ping simulado</h3>
      <p>
        Activá Ping, tocá dos equipos o elegilos en las listas y pulsá Enviar ping. El reloj se
        pausa. La flecha violeta va y la verde vuelve. El tiempo suma los retardos de los cables. En
        modo simple no necesitás una demanda ni direcciones IP. Si hay respuesta, todavía puede
        faltar capacidad. Volvé a pulsar Ping para editar. Pantalla completa amplía el mapa y
        Ajustar a pantalla encuadra la red.
      </p>
      <h3>Practicar con IPv4</h3>
      <p>
        En Escenarios, elegí Dos redes con IPv4. Hacé ping de PC a Servidor. En Configurar IP, elegí
        Router B, quitá la ruta y guardá. Repetí el ping. La ida sigue funcionando, pero el router
        perdió la ruta de vuelta. Revisá la sugerencia y repetí la prueba después de aplicarla.
      </p>
      <p>
        Para tu red, pulsá Avanzado y después Configurar IP. Asigná a cada equipo una dirección
        única. En cada router, configurá una IP por cable y agregá rutas para las redes remotas en
        ambos sentidos. Los switches unen equipos de la misma red. Simple conserva la configuración
        sin usarla. En Avanzado, la demanda necesita una ruta de ida y el ping también requiere la
        vuelta. Quitá la ruta del Router A para ver cómo se detienen los sobres en ese equipo y
        revisá la corrección en Diagnóstico en vivo.
      </p>
      <h3>Probar una red con tráfico</h3>
      <p>
        Elegí Red de oficina y pulsá Probar IA. A los 20 s, tocá Riesgo IA en el cable violeta o
        Probar solución en el diagnóstico. Vas a ver qué pasaría en los próximos 10 s con y sin la
        ampliación. En Ver cada segundo, buscá el pico de los 25 s.
      </p>
      <p>
        En Probar otra capacidad, probá 120 Mbps y después 150 Mbps. Con 120 Mbps se llena el cable.
        Con 150 Mbps queda margen. Podés aplicar el cambio y deshacerlo, o cerrar sin aplicar y
        pulsar Comprobar en 10 s para ver si se cumple la alerta original.
      </p>
      <h3>Simular tráfico</h3>
      <p>
        En Demandas elegí un recorrido guardado o creá uno con origen y destino. «Mbps manuales»
        indica que el tráfico se ingresó directamente. Pulsá Simular tráfico y, en Tipo de
        actividad, elegí una actividad o Combinar actividades para repartir los usuarios entre
        varios usos.
      </p>
      <p>
        En Red de oficina, probá Usuarios → Servidor web con 20 en navegación web, 10 en streaming,
        10 en videollamadas y 2 en descargas. Son 84 Mbps. Con los otros 20 Mbps que pasan por
        Router principal → Switch A, se supera el límite de 100 Mbps. Bajá a una descarga y compará.
        La simulación comprueba el pico de toda la red. La IA estima el riesgo a partir del
        historial hasta los 20 s. Guardá y pulsá Probar IA para verlo en el mapa.
      </p>
      <p>
        Por ejemplo, 10 usuarios viendo video Full HD requieren un estimado de 50 Mbps. Para
        representar el envío de video, elegí el servidor como origen. La simulación cubre el sentido
        elegido. Para una videollamada de ida y vuelta, agregá otra demanda con los extremos
        invertidos. Elegí Personalizado para ajustar los consumos y las operaciones por segundo.
      </p>
      <h3>Probar una tienda en Black Friday</h3>
      <p>
        Elegí Tienda · Black Friday y pulsá Probar IA. A los 20 s, abrí Probar solución. Alterná
        entre Actual, Ampliar y Desviar para ver por dónde pasarían los datos en el pico de los 25
        s. El respaldo entrega los mismos 120 Mbps que la ampliación y tarda 3 ms más de ida.
        Aplicar desvío mantiene el cable principal disponible. Podés deshacerlo.
      </p>
      <p>
        En la tienda, pulsá Ajustar usuarios y compras en Diagnóstico en vivo. Para descargas, usá
        el servidor como origen y los clientes como destino. Ingresá los usuarios simultáneos y las
        compras por segundo. Ajustá el tamaño de las páginas y de cada compra en Consumo por usuario
        y compra.
      </p>
      <p>
        El simulador mantiene fija la tasa de operaciones y busca el máximo de usuarios que deja la
        ruta por debajo del 100 % en el pico de 25 a 44 s. Incluye los demás envíos del mismo
        sentido. La IA calcula el riesgo con el historial. Probá el límite sugerido y guardá para
        simularlo, o pasá a Editar Mbps manualmente para personalizar los tiempos.
      </p>
      <h3>Probar una falla</h3>
      <p>
        En Escenarios, elegí Sucursal con respaldo. Pulsá Cortar junto a Cable y tocá el enlace
        entre Sucursal y Principal para ver cómo la demanda de 80 Mbps pasa a la ruta de 24 ms. Abrí
        Ver cuello de botella y después Comparar mejora. Para restaurar, usá Cortar otra vez sobre
        el cable caído. La vista previa conserva tu red hasta que pulses Aplicar.
      </p>
      <h3>Armar tu red</h3>
      <p>
        En Escenarios elegí Nueva red vacía. Arrastrá un cliente y un servidor al mapa, o elegí cada
        uno y tocá dónde colocarlo. Pulsá Cable y tocá los dos equipos. Guardá el enlace y abrí
        Demandas para definir cuánto tráfico enviar. En un enlace de 100 Mbps usá el pico de
        ejemplo. Probar IA avanza el reloj sin cambiar tus equipos.
      </p>
      <h3>Comparar dos redes al 81 %</h3>
      <p>
        En Estudio audiovisual y Biblioteca IPv4, pulsá Probar IA. A los 20 s la carga es la misma.
        En el estudio viene subiendo y en la biblioteca se mantiene estable. En pausa, abrí el
        pronóstico y elegí Simular el tráfico programado para revisar los próximos segundos sin
        mover el reloj.
      </p>
      <h3>Repetir la prueba</h3>
      <p>
        Reproducir desde 0 conserva los eventos. Reiniciar los quita y vuelve a la red base. Exportá
        el JSON para conservar una copia de la sesión.
      </p>
      <h3>Comprobar un pronóstico</h3>
      <p>
        Probar IA simula tu red a 5× y se detiene para mostrar el riesgo. Combina árboles de
        decisión y calibra su riesgo con regresión logística. Con 20 muestras estima si un sentido
        del enlace se saturará en los próximos 10 s. Elegí Comprobar en 10 s para contrastarlo con
        lo ocurrido. Los cortes y errores de IP se explican con reglas. Abrí Registro de
        pronósticos. Cambiá de método para comparar las alertas con lo ocurrido.
      </p>
      <h3>Usar el teclado</h3>
      <p>
        Con Tab podés saltar al resumen o a los enlaces desde el principio de la página. Usá Equipos
        para mover un nodo con las coordenadas X e Y, y Conectar para elegir los extremos. Abrí un
        enlace con Enter y cerrá el panel con Escape.
      </p>
      <p>La simulación usa redes ficticias y los pronósticos provienen de datos sintéticos.</p>
    </Dialog>
  )
}

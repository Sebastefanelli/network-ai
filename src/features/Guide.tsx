import { Dialog } from './Dialog'

export function Guide({ close }: { close: () => void }) {
  return (
    <Dialog title="Guía del laboratorio" className="guide" close={close}>
      <h3>Probar una falla</h3>
      <p>
        En Escenarios, elegí Sucursal con respaldo. Cortá el enlace principal para ver cómo la
        demanda de 80 Mbps pasa a la ruta de 24 ms. Abrí Ver cuello de botella y después Comparar
        mejora. La vista previa conserva tu red hasta que pulses Aplicar.
      </p>
      <h3>Armar tu red</h3>
      <p>
        En Escenarios elegí Nueva red vacía. Arrastrá un cliente y un servidor al mapa, o elegí cada
        uno y tocá dónde colocarlo. Pulsá Cable y tocá los dos equipos. Guardá el enlace y abrí
        Demandas para definir cuánto tráfico enviar.
      </p>
      <h3>Repetir la prueba</h3>
      <p>
        Reproducir desde 0 conserva los eventos. Reiniciar los quita y vuelve a la red base. Exportá
        el JSON para conservar una copia de la sesión.
      </p>
      <h3>Comprobar un pronóstico</h3>
      <p>
        Pulsá Probar IA. La demo se detiene a los 30 segundos simulados. Abrí Registro de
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

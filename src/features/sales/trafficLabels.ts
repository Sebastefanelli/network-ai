import type { Scenario } from '../../domain/scenario'
import { store } from '../../scenarios/store'

// El ejemplo de tienda usa términos comerciales para el mismo cálculo de tráfico.
export function trafficLabels(base: Scenario) {
  return base.id === store.id
    ? {
        rate: 'Compras por segundo',
        operations: 'compras',
        unit: 'compra',
        size: 'kB por página',
        interval: 'Segundos entre páginas',
        activity: 'Navegación',
        help: 'Las compras suman tráfico adicional a la navegación.',
        edit: 'Ajustar usuarios y compras',
      }
    : {
        rate: 'Operaciones por segundo',
        operations: 'operaciones',
        unit: 'operación',
        size: 'kB por envío',
        interval: 'Segundos entre envíos',
        activity: 'Uso habitual',
        help: 'Cada usuario genera envíos periódicos. Sumá las operaciones adicionales entre estos dos equipos, como consultas o descargas. Si no hay, usá cero.',
        edit: 'Ajustar tráfico',
      }
}

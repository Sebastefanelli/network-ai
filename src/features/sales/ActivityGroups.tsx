import { activitySchema, activityMbps, type MixedSale } from '../../domain/sale'
import { activities } from './activities'
import { number } from '../status'

type Props = { sale: MixedSale; update: (next: MixedSale) => void }

export function ActivityGroups({ sale, update }: Props) {
  return (
    <div className="activity-groups">
      <p>
        Ingresá los usuarios simultáneos por actividad. Si alguien hace dos cosas, contalo en ambas
        filas.
      </p>
      <div className="group-columns" aria-hidden="true">
        <span>Actividad</span>
        <span>Usuarios</span>
        <span>Mbps</span>
      </div>
      {activitySchema.options.map((id) => {
        const { name, icon: Icon } = activities[id]
        const count = sale.counts[id]
        return (
          <label className="group-columns" key={id}>
            <span>
              <Icon size={17} aria-hidden="true" />
              <span>
                {name}
                <small>{number(activityMbps(id))} Mbps por usuario</small>
              </span>
            </span>
            <input
              type="number"
              min={0}
              step={1}
              required
              aria-label={'Usuarios de ' + name}
              value={Number.isNaN(count) ? '' : count}
              onChange={(e) =>
                update({ ...sale, counts: { ...sale.counts, [id]: e.target.valueAsNumber } })
              }
            />
            <b>
              {Number.isSafeInteger(count) && count >= 0 ? number(activityMbps(id, count)) : '—'}
            </b>
          </label>
        )
      })}
    </div>
  )
}

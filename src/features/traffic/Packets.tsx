import type { LinkResult } from '../../engine/simulate'
import { trafficOn } from '../../engine/traffic'

// El cable y los sobres comparten la misma curva, incluso al mover los equipos.
export function cablePath(x: number, y: number, u: number, v: number, size: number) {
  const dx = u - x + size
  const dy = v - y
  const middle = (x + u) / 2
  if (Math.abs(dx) < size && Math.abs(dy) > size) {
    const gap = (Math.sign(dy) * size) / 2
    const left = x - size / 2,
      right = u + size / 2
    const row = (y + v) / 2
    return `M${left} ${y + gap} C${left} ${row} ${right} ${row} ${right} ${v - gap}`
  }
  if (dx < 0) {
    x -= size
    u += size
  }
  return `M${x} ${y} C${middle} ${y} ${middle} ${v} ${u} ${v}`
}

export function Packets({
  link,
  path,
  tone,
  short,
}: {
  link: LinkResult
  path: string
  tone: string
  short: boolean
}) {
  const traffic = trafficOn(link)
  const offsetPath = 'path("' + path + '")'
  return (
    <>
      {traffic.map(({ direction, mbps }) => {
        const reverse = direction === 'reverse'
        return (
          <g
            key={direction}
            className={'stream ' + tone}
            data-direction={direction}
            data-mbps={mbps}
            aria-hidden="true"
            pointerEvents="none"
          >
            <path
              d="M-5 -5 L1 0 L-5 5"
              className={'arrow ' + tone}
              style={{
                offsetPath,
                offsetDistance: reverse ? '10%' : '90%',
                offsetRotate: reverse ? 'reverse' : 'auto',
              }}
            />
            {(short || traffic.length > 1 ? [0] : [0, 1]).map((i) => (
              <g
                key={i}
                className="packet"
                style={{
                  offsetPath,
                  offsetRotate: reverse ? 'reverse' : 'auto',
                  animationDirection: reverse ? 'reverse' : 'normal',
                  animationDelay: i ? 'var(--second-packet)' : 'var(--first-packet)',
                  offsetDistance: reverse ? '76%' : '24%',
                }}
              >
                <g
                  transform={`translate(0 ${traffic.length > 1 ? -8 : 0}) scale(${short ? 0.76 : 1})`}
                >
                  <path className="trail" d="M-11 0H-30" />
                  <rect x="-10" y="-7" width="20" height="14" rx="3.5" />
                  <path className="fold" d="M-8 -5L0 1L8 -5" />
                </g>
              </g>
            ))}
          </g>
        )
      })}
    </>
  )
}

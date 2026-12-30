import type { ReactNode } from 'react'

/**
 * The fine-line rosettes printed on banknotes are one wavy closed curve repeated at small angles.
 * The numbers come from the group's token, so every group keeps its own pattern.
 */
export function rosette(petals: number, depth: number, radius = 100): string {
  const steps = petals * 16
  const points = Array.from({ length: steps }, (_, step) => {
    const angle = (step / steps) * 2 * Math.PI
    const r = radius * (1 - depth + depth * Math.cos(petals * angle))
    return `${(r * Math.cos(angle)).toFixed(1)} ${(r * Math.sin(angle)).toFixed(1)}`
  })
  return `M${points.join('L')}Z`
}

/** A rosette with room in the middle, as on the app icon. */
export function Rosette() {
  const curve = rosette(8, 0.3, 48)
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden>
      {[0, 9, 18, 27, 36].map((turn) => (
        <path key={turn} d={curve} transform={`rotate(${turn})`} />
      ))}
    </svg>
  )
}

function numbersFrom(token: string) {
  let n = 0
  for (const char of token) n = (n * 31 + char.charCodeAt(0)) >>> 0
  return { hue: n % 9, petals: 7 + (n % 5), depth: 0.22 + ((n >>> 8) % 5) * 0.045 }
}

const LAYERS = 9

interface Props {
  token: string
  /** A position in the palette, to choose the colour instead of leaving it to the token. */
  hue?: number
  children: ReactNode
}

export function Note({ token, hue, children }: Props) {
  const own = numbersFrom(token)
  const { petals } = own
  const curve = rosette(petals, own.depth)
  const turns = Array.from({ length: LAYERS }, (_, layer) => (layer * 360) / petals / LAYERS)
  const id = `rosette-${token}`
  return (
    <div className={`note hue-${hue ?? own.hue}`}>
      <svg className="note-art" viewBox="0 0 400 200" preserveAspectRatio="xMaxYMid slice" aria-hidden>
        <defs>
          <path id={id} d={curve} vectorEffect="non-scaling-stroke" />
        </defs>
        <g transform="translate(352 100)">
          {turns.map((turn) => (
            <use key={turn} href={`#${id}`} transform={`rotate(${turn})`} />
          ))}
          {turns.map((turn) => (
            <use key={turn} href={`#${id}`} transform={`scale(.45) rotate(${-turn})`} />
          ))}
        </g>
      </svg>
      {children}
    </div>
  )
}

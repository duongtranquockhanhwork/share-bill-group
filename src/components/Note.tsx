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

function numbersFrom(token: string) {
  let n = 0
  for (const char of token) n = (n * 31 + char.charCodeAt(0)) >>> 0
  return { hue: n % 9, petals: 7 + (n % 5), depth: 0.22 + ((n >>> 8) % 5) * 0.045, layers: 9 }
}

export function noteHue(token: string): string {
  return `hue-${numbersFrom(token).hue}`
}

export function Note({ token, children }: { token: string; children: ReactNode }) {
  const { petals, depth, layers } = numbersFrom(token)
  const curve = rosette(petals, depth)
  const turns = Array.from({ length: layers }, (_, layer) => (layer * 360) / petals / layers)
  const id = `rosette-${token}`
  return (
    <div className={`note ${noteHue(token)}`}>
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

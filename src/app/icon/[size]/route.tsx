import { ImageResponse } from 'next/og'
import { rosette } from '@/components/Note'

export const dynamicParams = false

export function generateStaticParams() {
  return ['180', '192', '512'].map((size) => ({ size }))
}

/** The app icon, drawn at build time from the same rosette as the notes, with a level "=" for "even". */
export async function GET(_: Request, { params }: RouteContext<'/icon/[size]'>) {
  const size = Number((await params).size)
  const curve = rosette(8, 0.3, 40)
  const turns = [0, 9, 18, 27, 36]
  return new ImageResponse(
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="-50 -50 100 100">
      <title>Sòng Phẳng</title>
      <rect x="-50" y="-50" width="100" height="100" fill="#8c2f5d" />
      <g fill="none" stroke="#f3c6da" strokeOpacity="0.55" strokeWidth="0.7">
        {turns.map((turn) => (
          <path key={turn} d={curve} transform={`rotate(${turn})`} />
        ))}
      </g>
      <circle r="19" fill="#8c2f5d" />
      <g fill="#ffffff">
        <rect x="-12" y="-8" width="24" height="5.5" rx="1.5" />
        <rect x="-12" y="2.5" width="24" height="5.5" rx="1.5" />
      </g>
    </svg>,
    { width: size, height: size },
  )
}

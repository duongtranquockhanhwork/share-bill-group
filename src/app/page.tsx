import { Home } from '@/components/Home'
import { choice } from '@/server/choices'

export default async function Page() {
  const count = Number(await choice('groups'))
  // A cookie can hold anything.
  return <Home groupCount={Number.isInteger(count) ? Math.min(Math.max(count, 0), 50) : 0} />
}

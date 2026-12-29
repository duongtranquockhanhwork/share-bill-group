import { groups, respond } from '@/server/http'
import { createSample } from '@/server/sample'

export function POST() {
  return respond(() => createSample(groups()), 201)
}

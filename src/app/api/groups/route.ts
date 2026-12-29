import { body, groups, respond } from '@/server/http'
import { newGroup } from '@/server/schemas'

export function POST(request: Request) {
  return respond(async () => groups().create(await body(request, newGroup)), 201)
}

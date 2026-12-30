import { body, groups, respond } from '@/server/http'
import { byActor } from '@/server/schemas'

export async function POST(request: Request, { params }: RouteContext<'/api/groups/[token]/members/[id]/restore'>) {
  const { token, id } = await params
  return respond(async () => groups().returnMember(token, id, (await body(request, byActor)).actorId))
}

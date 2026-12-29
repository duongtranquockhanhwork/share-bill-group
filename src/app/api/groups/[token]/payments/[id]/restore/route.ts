import { body, groups, respond } from '@/server/http'
import { byActor } from '@/server/schemas'

export async function POST(request: Request, { params }: RouteContext<'/api/groups/[token]/payments/[id]/restore'>) {
  const { token, id } = await params
  return respond(async () => groups().setDeleted(token, 'payment', id, (await body(request, byActor)).actorId, false))
}

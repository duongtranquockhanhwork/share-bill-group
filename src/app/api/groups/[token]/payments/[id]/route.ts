import { body, groups, respond } from '@/server/http'
import { byActor } from '@/server/schemas'

export async function DELETE(request: Request, { params }: RouteContext<'/api/groups/[token]/payments/[id]'>) {
  const { token, id } = await params
  return respond(async () => groups().setDeleted(token, 'payment', id, (await body(request, byActor)).actorId, true))
}

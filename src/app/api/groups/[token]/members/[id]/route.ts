import { body, groups, respond } from '@/server/http'
import { byActor, memberPatch } from '@/server/schemas'

type Context = RouteContext<'/api/groups/[token]/members/[id]'>

export async function PATCH(request: Request, { params }: Context) {
  const { token, id } = await params
  return respond(async () => groups().updateMember(token, id, await body(request, memberPatch)))
}

export async function DELETE(request: Request, { params }: Context) {
  const { token, id } = await params
  return respond(async () => groups().removeMember(token, id, (await body(request, byActor)).actorId))
}

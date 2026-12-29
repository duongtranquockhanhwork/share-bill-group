import { body, groups, respond } from '@/server/http'
import { byActor, expensePatch } from '@/server/schemas'

type Context = RouteContext<'/api/groups/[token]/expenses/[id]'>

export async function PUT(request: Request, { params }: Context) {
  const { token, id } = await params
  return respond(async () => groups().editExpense(token, id, await body(request, expensePatch)))
}

export async function DELETE(request: Request, { params }: Context) {
  const { token, id } = await params
  return respond(async () => groups().setDeleted(token, 'expense', id, (await body(request, byActor)).actorId, true))
}

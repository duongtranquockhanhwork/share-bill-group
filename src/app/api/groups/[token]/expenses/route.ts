import { body, groups, respond } from '@/server/http'
import { newExpense } from '@/server/schemas'

export async function POST(request: Request, { params }: RouteContext<'/api/groups/[token]/expenses'>) {
  const { token } = await params
  return respond(async () => groups().addExpense(token, await body(request, newExpense)), 201)
}

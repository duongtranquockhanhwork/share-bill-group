import { body, groups, respond } from '@/server/http'
import { newPayment } from '@/server/schemas'

export async function POST(request: Request, { params }: RouteContext<'/api/groups/[token]/payments'>) {
  const { token } = await params
  return respond(async () => groups().addPayment(token, await body(request, newPayment)), 201)
}

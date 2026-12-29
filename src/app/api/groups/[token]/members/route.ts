import { body, groups, respond } from '@/server/http'
import { newMember } from '@/server/schemas'

export async function POST(request: Request, { params }: RouteContext<'/api/groups/[token]/members'>) {
  const { token } = await params
  return respond(async () => groups().addMember(token, await body(request, newMember)), 201)
}

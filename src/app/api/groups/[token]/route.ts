import type { NextRequest } from 'next/server'
import { body, groups, respond } from '@/server/http'
import { groupPatch } from '@/server/schemas'

type Context = RouteContext<'/api/groups/[token]'>

/** Phones ask every few seconds. When nothing changed the answer is an empty 204. */
export async function GET(request: NextRequest, { params }: Context) {
  const { token } = await params
  const known = request.nextUrl.searchParams.get('revision')
  try {
    if (known && Number(known) === groups().revision(token)) return new Response(null, { status: 204 })
  } catch {
    // Unknown group: the full read below gives the proper error.
  }
  return respond(() => groups().get(token))
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const { token } = await params
  return respond(async () => groups().updateGroup(token, await body(request, groupPatch)))
}

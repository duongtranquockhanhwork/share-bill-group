import type { z } from 'zod'
import { getDb } from './db'
import { GroupError, Groups, type Problem } from './groups'

const STATUS: Record<Problem, number> = {
  'not-found': 404,
  conflict: 409,
  closed: 409,
  'member-owes': 409,
  'name-taken': 409,
  'too-many-members': 409,
  'already-paid': 409,
  'bad-split': 422,
  invalid: 422,
}

/** In bytes. The largest honest request, an expense split between 30 people, is about 3 KB. */
const MAX_BODY = 32_000

export function groups(): Groups {
  return new Groups(getDb())
}

/** Stops reading as soon as the limit is passed, so that a huge upload cannot fill the memory. */
async function readText(request: Request): Promise<string> {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of request.body ?? []) {
    size += chunk.length
    if (size > MAX_BODY) throw new GroupError('invalid')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** Reads and checks a JSON body. Anything unexpected is a 422, never a half-applied change. */
export async function body<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const text = await readText(request)
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new GroupError('invalid')
  }
  const result = schema.safeParse(json)
  if (!result.success) throw new GroupError('invalid')
  return result.data
}

/** Runs a handler and turns the errors it is expected to throw into JSON answers. */
export async function respond(work: () => unknown | Promise<unknown>, status = 200): Promise<Response> {
  try {
    return Response.json(await work(), { status, headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof GroupError) return Response.json({ problem: error.problem }, { status: STATUS[error.problem] })
    console.error(error)
    return Response.json({ problem: 'server' }, { status: 500 })
  }
}

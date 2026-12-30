import type { Group } from '@/core/model'
import type { Messages } from '@/i18n'
import type {
  ExpensePatch,
  GroupPatch,
  MemberPatch,
  NewExpense,
  NewGroup,
  NewMember,
  NewPayment,
} from '@/server/schemas'

export type ProblemKey = keyof Messages['problems']

export class ApiError extends Error {
  constructor(readonly problem: ProblemKey) {
    super(problem)
  }
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`/api/groups${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    })
  } catch {
    throw new ApiError('offline')
  }
  if (response.ok) return response
  const { problem } = (await response.json().catch(() => ({}))) as { problem?: ProblemKey }
  throw new ApiError(problem ?? 'server')
}

const group = async (method: string, path: string, body?: unknown): Promise<Group> =>
  (await send(method, path, body)).json()

export const createGroup = (body: NewGroup) => group('POST', '', body)
export const createSampleGroup = () => group('POST', '/sample')

/** Returns null when the group is still at `revision`. */
export async function fetchNewer(token: string, revision: number): Promise<Group | null> {
  const response = await send('GET', `/${token}?revision=${revision}`)
  return response.status === 204 ? null : response.json()
}

/** Changes to one group. Each returns the whole group as it is after the change. */
export function groupApi(token: string) {
  const at = (path: string) => `/${token}/${path}`
  return {
    update: (body: GroupPatch) => group('PATCH', `/${token}`, body),
    addMember: (body: NewMember) => group('POST', at('members'), body),
    updateMember: (id: string, body: MemberPatch) => group('PATCH', at(`members/${id}`), body),
    removeMember: (id: string, actorId: string) => group('DELETE', at(`members/${id}`), { actorId }),
    returnMember: (id: string, actorId: string) => group('POST', at(`members/${id}/restore`), { actorId }),
    addExpense: (body: NewExpense) => group('POST', at('expenses'), body),
    editExpense: (id: string, body: ExpensePatch) => group('PUT', at(`expenses/${id}`), body),
    addPayment: (body: NewPayment) => group('POST', at('payments'), body),
    remove: (what: 'expenses' | 'payments', id: string, actorId: string) =>
      group('DELETE', at(`${what}/${id}`), { actorId }),
    restore: (what: 'expenses' | 'payments', id: string, actorId: string) =>
      group('POST', at(`${what}/${id}/restore`), { actorId }),
  }
}

export type GroupApi = ReturnType<typeof groupApi>

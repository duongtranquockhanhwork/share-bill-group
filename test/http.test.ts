import { expect, test, vi } from 'vitest'
import { z } from 'zod'
import { body, respond } from '@/server/http'

const schema = z.object({ name: z.string() })
// Node needs "duplex" to send a stream, and the types do not know it yet.
const post = (content: BodyInit) =>
  new Request('http://localhost/', { method: 'POST', body: content, duplex: 'half' } as RequestInit)

test('reads a JSON body', async () => {
  expect(await body(post('{"name":"Đà Lạt"}'), schema)).toEqual({ name: 'Đà Lạt' })
})

test.each(['', '{', '[]', '{"name":1}'])('refuses %j', async (content) => {
  await expect(body(post(content), schema)).rejects.toThrow('invalid')
})

test('stops reading an upload that is too big', async () => {
  let sent = 0
  const endless = new ReadableStream({
    pull(controller) {
      sent += 10_000
      controller.enqueue(new Uint8Array(10_000).fill(32))
    },
  })
  await expect(body(post(endless), schema)).rejects.toThrow('invalid')
  expect(sent).toBeLessThan(100_000)
})

test('answers with the problem and its status', async () => {
  const refused = await respond(() => body(post('{'), schema))
  expect([refused.status, await refused.json()]).toEqual([422, { problem: 'invalid' }])
})

test('logs an unexpected error but does not send its text', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const failed = await respond(() => {
    throw new Error('/secret/path')
  })
  expect([failed.status, await failed.json()]).toEqual([500, { problem: 'server' }])
  expect(log).toHaveBeenCalledOnce()
  log.mockRestore()
})

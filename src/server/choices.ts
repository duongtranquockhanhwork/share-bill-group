import { cookies } from 'next/headers'
import type { Cookie } from '@/client/cookies'
import { type Messages, messages, toLang } from '@/i18n'

/** What the browser chose earlier, see src/client/cookies.ts. */
export async function choice(name: Cookie): Promise<string | undefined> {
  return (await cookies()).get(name)?.value
}

export async function chosenMessages(): Promise<Messages> {
  return messages(toLang(await choice('lang')))
}

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { GroupScreen } from '@/components/GroupScreen'
import type { Group } from '@/core/model'
import { GroupError } from '@/server/groups'
import { groups } from '@/server/http'

type Props = PageProps<'/g/[token]'>

function load(token: string): Group | null {
  try {
    return groups().get(token)
  } catch (error) {
    if (error instanceof GroupError) return null
    throw error
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // Chat apps show this title in link previews, so it says which group the invitation is for.
  return { title: load((await params).token)?.name, robots: { index: false, follow: false } }
}

export default async function Page({ params }: Props) {
  const group = load((await params).token)
  if (!group) notFound()
  return <GroupScreen initial={group} />
}

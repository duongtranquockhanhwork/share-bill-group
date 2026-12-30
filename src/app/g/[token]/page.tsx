import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { GroupScreen } from '@/components/GroupScreen'
import type { Group } from '@/core/model'
import { chosenMessages } from '@/server/choices'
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
  const t = await chosenMessages()
  const group = load((await params).token)
  if (!group) return { title: t.notFoundTitle }
  // Chat apps show this in link previews, so it says which group the invitation is for, but nothing about money.
  const people = group.members.filter((member) => !member.left).length
  return { title: group.name, description: t.invitation(people), robots: { index: false, follow: false } }
}

export default async function Page({ params }: Props) {
  const group = load((await params).token)
  if (!group) notFound()
  return <GroupScreen initial={group} />
}

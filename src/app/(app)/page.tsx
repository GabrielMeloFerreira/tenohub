import AppShell from '@/components/layout/AppShell'
import { listFolders } from '@/features/folders/server/queries'
import { listNotes } from '@/features/notes/server/queries'
import { listNoteTagLinks, listTags } from '@/features/tags/server/queries'
import { listTasks } from '@/features/tasks/server/queries'
import { requireUser } from '@/server/auth'

export default async function Home() {
  const user = await requireUser()
  const [initialNotes, initialFolders, initialTags, initialNoteTagLinks, initialTasks] =
    await Promise.all([
      listNotes(user.id),
      listFolders(user.id),
      listTags(user.id),
      listNoteTagLinks(user.id),
      listTasks(user.id),
    ])

  const meta = user.user_metadata ?? {}
  const name =
    (meta.name as string | undefined) ??
    (meta.full_name as string | undefined) ??
    user.email?.split('@')[0] ??
    'você'
  const avatarUrl = (meta.avatar_url as string | undefined) ?? (meta.picture as string | undefined)

  return (
    <AppShell
      initialNotes={initialNotes}
      initialFolders={initialFolders}
      initialTags={initialTags}
      initialNoteTagLinks={initialNoteTagLinks}
      initialTasks={initialTasks}
      user={{ name, email: user.email ?? '', avatarUrl: avatarUrl ?? null }}
    />
  )
}

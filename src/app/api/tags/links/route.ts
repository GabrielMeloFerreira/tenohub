import { listNoteTagLinks } from '@/features/tags/server/queries'
import { withUser } from '@/server/api'

export const GET = withUser((user) => listNoteTagLinks(user.id))

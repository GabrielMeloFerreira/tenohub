import { listNotes, listTrashedNotes } from '@/features/notes/server/queries'
import { withUser } from '@/server/api'

/** GET /api/notes — notas ativas. GET /api/notes?trash=1 — lixeira. */
export const GET = withUser((user, request) => {
  const trash = new URL(request.url).searchParams.get('trash') === '1'
  return trash ? listTrashedNotes(user.id) : listNotes(user.id)
})

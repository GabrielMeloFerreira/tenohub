import { ensureDefaultColumns, listTaskColumns } from '@/features/tasks/server/queries'
import { newId } from '@/lib/id'
import { withUser } from '@/server/api'

export const GET = withUser(async (user) => {
  await ensureDefaultColumns(user.id, newId)
  return listTaskColumns(user.id)
})

import { listRecentFocusSessions } from '@/features/tasks/server/queries'
import { withUser } from '@/server/api'

export const GET = withUser((user) => listRecentFocusSessions(user.id))

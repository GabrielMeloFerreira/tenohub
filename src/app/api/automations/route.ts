import { listAutomations } from '@/features/tasks/server/queries'
import { withUser } from '@/server/api'

export const GET = withUser((user) => listAutomations(user.id))

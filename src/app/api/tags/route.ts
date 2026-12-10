import { listTags } from '@/features/tags/server/queries'
import { withUser } from '@/server/api'

export const GET = withUser((user) => listTags(user.id))

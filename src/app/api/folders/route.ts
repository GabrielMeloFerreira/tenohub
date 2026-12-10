import { listFolders } from '@/features/folders/server/queries'
import { withUser } from '@/server/api'

export const GET = withUser((user) => listFolders(user.id))

import 'server-only'

import { eq } from 'drizzle-orm'

import { db } from '@/server/db'
import { userPreferences } from '@/server/db/schema'
import { parseAppearance, type Appearance } from '../catalog'

/** Aparência salva na conta, ou null se o usuário nunca mudou nada. */
export async function getAppearance(userId: string): Promise<Appearance | null> {
  const [row] = await db
    .select({ appearance: userPreferences.appearance })
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1)
  return row ? parseAppearance(row.appearance) : null
}

'use server'

import { ok, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { listRecentFocusSessions } from '@/features/tasks/server/queries'

/** Sessões de foco das últimas 12 semanas (gráficos da tela Estatísticas). */
export async function listFocusHistory(): Promise<ActionResult<{ sessions: { minutes: number; endedAt: Date }[] }>> {
  const user = await requireUser()
  const rows = await listRecentFocusSessions(user.id, 84)
  return ok({ sessions: rows.map((r) => ({ minutes: r.minutes, endedAt: r.endedAt })) })
}

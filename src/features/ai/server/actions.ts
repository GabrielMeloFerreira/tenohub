'use server'

import { ok, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import type { AiStatus } from '../catalog'
import { aiStatus } from './usage'

/** Limite e uso da IA neste mês (menu da IA e tela do Pro). */
export async function getAiStatus(): Promise<ActionResult<{ status: AiStatus }>> {
  const user = await requireUser()
  return ok({ status: await aiStatus(user) })
}

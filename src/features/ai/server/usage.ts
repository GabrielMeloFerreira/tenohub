import 'server-only'

import { and, eq, sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { addonSubscriptions, aiUsage } from '@/server/db/schema'
import { getPlan, type PlanUser } from '@/server/plan'
import { AI_LIMITS, usagePeriod, type AiSource, type AiStatus } from '../catalog'

/** Assinatura de IA ativa (cartão ativo ou período de Pix ainda valendo). */
export async function activeAddon(userId: string): Promise<{ until: Date | null } | null> {
  const [row] = await db
    .select()
    .from(addonSubscriptions)
    .where(and(eq(addonSubscriptions.userId, userId), eq(addonSubscriptions.addon, 'ai')))
    .limit(1)
  if (!row || (row.status !== 'active' && row.status !== 'trialing')) return null
  if (row.currentPeriodEnd && row.currentPeriodEnd.getTime() < Date.now()) return null
  return { until: row.currentPeriodEnd }
}

/** Quanto a pessoa pode usar neste mês e quanto já usou. */
export async function aiStatus(user: PlanUser): Promise<AiStatus> {
  const [addon, plan, [usage]] = await Promise.all([
    activeAddon(user.id),
    getPlan(user),
    db
      .select({ requests: aiUsage.requests })
      .from(aiUsage)
      .where(and(eq(aiUsage.userId, user.id), eq(aiUsage.period, usagePeriod())))
      .limit(1),
  ])
  const source: AiSource = addon ? 'addon' : plan.tier === 'pro' ? 'pro' : 'free'
  return {
    configured: Boolean(process.env.ANTHROPIC_API_KEY),
    source,
    limit: AI_LIMITS[source],
    used: usage?.requests ?? 0,
    addonUntil: addon?.until ?? null,
  }
}

/**
 * Reserva um uso, se ainda couber no limite (numa escrita só: dois pedidos ao mesmo
 * tempo não passam do limite). Devolve quantos já foram usados, ou null se acabou.
 */
export async function reserveAiUse(userId: string, limit: number): Promise<number | null> {
  const period = usagePeriod()
  const rows = await db.execute<{ requests: number }>(sql`
    insert into ai_usage (user_id, period, requests) values (${userId}, ${period}, 1)
    on conflict (user_id, period) do update set requests = ai_usage.requests + 1
    where ai_usage.requests < ${limit}
    returning requests
  `)
  if (rows.length === 0) return null
  // O insert inicial não confere o limite: limite 0 não usa nada.
  if (rows[0].requests > limit) {
    await refundAiUse(userId)
    return null
  }
  return rows[0].requests
}

/** Devolve o uso quando a IA falhou antes de responder. */
export async function refundAiUse(userId: string) {
  await db
    .update(aiUsage)
    .set({ requests: sql`greatest(${aiUsage.requests} - 1, 0)` })
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.period, usagePeriod())))
}

export async function recordAiTokens(userId: string, input: number, output: number) {
  await db
    .update(aiUsage)
    .set({
      inputTokens: sql`${aiUsage.inputTokens} + ${Math.max(0, Math.round(input))}`,
      outputTokens: sql`${aiUsage.outputTokens} + ${Math.max(0, Math.round(output))}`,
    })
    .where(and(eq(aiUsage.userId, userId), eq(aiUsage.period, usagePeriod())))
}

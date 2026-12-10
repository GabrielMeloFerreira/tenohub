import 'server-only'

import { eq } from 'drizzle-orm'

import { db } from '@/server/db'
import { subscriptions } from '@/server/db/schema'

import type { PlanInfo } from '@/lib/plan'

export type Plan = PlanInfo

const FREE: Plan = { tier: 'free', trialDaysLeft: null }

/**
 * Plano do usuário, pela tabela `subscriptions` (preenchida pelo gateway de pagamento
 * quando ele existir). Pro = plano 'pro' com status ativo ou em teste, dentro do período.
 */
export async function getPlan(userId: string): Promise<Plan> {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1)
  if (!sub || sub.plan !== 'pro') return FREE
  if (sub.status !== 'active' && sub.status !== 'trialing') return FREE

  const end = sub.currentPeriodEnd
  if (end && end.getTime() < Date.now()) return FREE

  const trialDaysLeft =
    sub.status === 'trialing' && end ? Math.max(0, Math.ceil((end.getTime() - Date.now()) / 86_400_000)) : null
  return { tier: 'pro', trialDaysLeft }
}

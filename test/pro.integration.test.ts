import { beforeEach, describe, expect, it } from 'vitest'

import type { CheckoutInput } from '@/features/pro/catalog'
import { startCheckout } from '@/features/pro/server/actions'
import { db } from '@/server/db'
import { subscriptions } from '@/server/db/schema'
import { signInAs } from './auth-state'
import { ALICE, hasTestDb, resetDb } from './db'

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000)

describe.skipIf(!hasTestDb)('assinatura do Pro (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(ALICE)
  })

  it('sem gateway ainda: responde indisponível e não grava assinatura', async () => {
    expect(await startCheckout({ cycle: 'yearly', method: 'card' })).toMatchObject({ ok: false, code: 'unavailable' })
    expect(await startCheckout({ cycle: 'monthly', method: 'pix' })).toMatchObject({ ok: false, code: 'unavailable' })
    expect(await db.select().from(subscriptions)).toEqual([])
  })

  it('recusa plano ou forma de pagamento inválidos', async () => {
    const bad = { cycle: 'lifetime', method: 'card' } as unknown as CheckoutInput
    expect(await startCheckout(bad)).toMatchObject({ ok: false, code: 'invalid' })
  })

  it('quem já paga o Pro não assina de novo; quem está no teste pode', async () => {
    await db.insert(subscriptions).values({ userId: ALICE, plan: 'pro', status: 'trialing', currentPeriodEnd: inDays(7) })
    expect(await startCheckout({ cycle: 'yearly', method: 'card' })).toMatchObject({ code: 'unavailable' })

    await db.update(subscriptions).set({ status: 'active', currentPeriodEnd: inDays(30) })
    expect(await startCheckout({ cycle: 'yearly', method: 'card' })).toMatchObject({ code: 'conflict' })
  })

  it('exige login', async () => {
    signInAs(null)
    await expect(startCheckout({ cycle: 'monthly', method: 'card' })).rejects.toThrow('NEXT_REDIRECT')
  })
})

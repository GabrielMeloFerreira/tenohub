'use server'

import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { calendarFeeds } from '@/server/db/schema'
import { getPlan } from '@/server/plan'
import { isValidTimezone } from '../calendar-feed'

/*
 * Link secreto do calendário (.ics) para assinar no Google Agenda, Apple ou Outlook
 * (Pro). Quem tem o link vê os eventos e tarefas com prazo: "Gerar outro link" invalida
 * o anterior.
 */

const tzSchema = z.object({
  timezone: z.string().refine(isValidTimezone, 'Fuso horário inválido.'),
})

const newToken = () => randomBytes(32).toString('base64url')

export async function getCalendarFeed(): Promise<ActionResult<{ token: string | null }>> {
  const user = await requireUser()
  const [row] = await db
    .select({ token: calendarFeeds.token })
    .from(calendarFeeds)
    .where(eq(calendarFeeds.userId, user.id))
    .limit(1)
  return ok({ token: row?.token ?? null })
}

/** Liga o link (ou troca por um novo, com `rotate`). Atualiza o fuso em todo caso. */
export async function enableCalendarFeed(
  input: z.input<typeof tzSchema> & { rotate?: boolean }
): Promise<ActionResult<{ token: string }>> {
  const user = await requireUser()
  const parsed = parseInput(tzSchema, input)
  if (!parsed.success) return parsed.failure
  if ((await getPlan(user)).tier !== 'pro') return fail('forbidden', 'O calendário em outros apps é um recurso Pro.')

  const { timezone } = parsed.data
  const [current] = await db
    .select({ token: calendarFeeds.token })
    .from(calendarFeeds)
    .where(eq(calendarFeeds.userId, user.id))
    .limit(1)
  const token = current && !input.rotate ? current.token : newToken()
  await db
    .insert(calendarFeeds)
    .values({ userId: user.id, token, timezone })
    .onConflictDoUpdate({ target: calendarFeeds.userId, set: { token, timezone } })
  return ok({ token })
}

export async function disableCalendarFeed(): Promise<ActionResult> {
  const user = await requireUser()
  await db.delete(calendarFeeds).where(eq(calendarFeeds.userId, user.id))
  return ok()
}

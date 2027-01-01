'use server'

import { and, asc, count, eq } from 'drizzle-orm'
import { z } from 'zod'

import { contentSchema } from '@/features/notes/server/schema'
import { fail, ok, parseInput, type ActionResult } from '@/lib/action-result'
import { requireUser } from '@/server/auth'
import { db } from '@/server/db'
import { templates } from '@/server/db/schema'
import { getPlan } from '@/server/plan'
import { MAX_USER_TEMPLATES } from '../catalog'
import type { UserTemplate } from '../types'

/*
 * Modelos do próprio usuário ("Salvar como modelo"): recurso Pro. Quem deixa de ser Pro
 * continua vendo os modelos que criou, mas não cria novos.
 */

const name = z.string().trim().min(1, 'Dê um nome ao modelo.').max(80, 'Nome longo demais.')
const taskContent = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional(),
  priority: z.number().int().min(0).max(4).optional(),
  checklist: z.array(z.string().trim().min(1).max(200)).max(50),
})
const createSchema = z.discriminatedUnion('kind', [
  z.object({ id: z.uuid(), kind: z.literal('note'), name, content: contentSchema }),
  z.object({ id: z.uuid(), kind: z.literal('task'), name, content: taskContent }),
])
const idSchema = z.object({ id: z.uuid() })

export async function listTemplates(): Promise<ActionResult<{ templates: UserTemplate[] }>> {
  const user = await requireUser()
  const rows = await db
    .select({ id: templates.id, kind: templates.kind, name: templates.name, content: templates.content, createdAt: templates.createdAt })
    .from(templates)
    .where(eq(templates.userId, user.id))
    .orderBy(asc(templates.createdAt))
  return ok({ templates: rows as UserTemplate[] })
}

export async function createTemplate(input: z.input<typeof createSchema>): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(createSchema, input)
  if (!parsed.success) return parsed.failure
  if ((await getPlan(user)).tier !== 'pro') return fail('forbidden', 'Criar modelos é um recurso Pro.')

  const [{ n }] = await db.select({ n: count() }).from(templates).where(eq(templates.userId, user.id))
  if (n >= MAX_USER_TEMPLATES) return fail('invalid', `Você chegou ao limite de ${MAX_USER_TEMPLATES} modelos.`)

  const { id, kind, content } = parsed.data
  await db
    .insert(templates)
    .values({ id, userId: user.id, kind, name: parsed.data.name, content: content as Record<string, unknown> })
    .onConflictDoNothing()
  return ok()
}

export async function deleteTemplate(input: z.input<typeof idSchema>): Promise<ActionResult> {
  const user = await requireUser()
  const parsed = parseInput(idSchema, input)
  if (!parsed.success) return parsed.failure
  await db.delete(templates).where(and(eq(templates.id, parsed.data.id), eq(templates.userId, user.id)))
  return ok()
}

import 'server-only'

import { and, eq, sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { noteTags, notes, tags } from '@/server/db/schema'
import type { NoteTagLink, Tag } from '../types'

export function listTags(userId: string): Promise<Tag[]> {
  return db
    .select()
    .from(tags)
    .where(eq(tags.userId, userId))
    .orderBy(sql`lower(${tags.name})`)
}

/** Todos os vínculos nota ↔ tag das notas do usuário (inclusive as da lixeira). */
export function listNoteTagLinks(userId: string): Promise<NoteTagLink[]> {
  return db
    .select({ noteId: noteTags.noteId, tagId: noteTags.tagId })
    .from(noteTags)
    .innerJoin(notes, eq(notes.id, noteTags.noteId))
    .where(eq(notes.userId, userId))
}

/** Tag do usuário com esse nome, sem diferenciar maiúsculas. */
export async function findTagByName(userId: string, name: string): Promise<Tag | null> {
  const [tag] = await db
    .select()
    .from(tags)
    .where(and(eq(tags.userId, userId), sql`lower(${tags.name}) = lower(${name})`))
    .limit(1)
  return tag ?? null
}

export async function tagBelongsTo(userId: string, tagId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.id, tagId), eq(tags.userId, userId)))
    .limit(1)
  return Boolean(row)
}

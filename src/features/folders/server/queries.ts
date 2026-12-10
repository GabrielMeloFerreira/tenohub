import 'server-only'

import { and, asc, eq, isNull, sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { folders, notes } from '@/server/db/schema'
import type { FolderWithCount } from '../types'

/** Pastas do usuário na ordem definida por ele, com o número de notas ativas. */
export function listFolders(userId: string): Promise<FolderWithCount[]> {
  return db
    .select({
      id: folders.id,
      userId: folders.userId,
      name: folders.name,
      color: folders.color,
      position: folders.position,
      createdAt: folders.createdAt,
      deletedAt: folders.deletedAt,
      noteCount: sql<number>`count(${notes.id})`.mapWith(Number),
    })
    .from(folders)
    // O filtro por notes.userId impede que nota de outra pessoa entre na contagem.
    .leftJoin(
      notes,
      and(eq(notes.folderId, folders.id), eq(notes.userId, userId), isNull(notes.deletedAt))
    )
    .where(and(eq(folders.userId, userId), isNull(folders.deletedAt)))
    .groupBy(folders.id)
    .orderBy(asc(folders.position), asc(folders.createdAt))
}

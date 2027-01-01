import 'server-only'

import { sql } from 'drizzle-orm'

import { newId } from '@/lib/id'
import { db } from '@/server/db'
import { MAX_VERSIONS_PER_NOTE, PRO_HISTORY_DAYS, VERSION_GAP_MINUTES } from '../versions'

/**
 * Guarda o conteúdo atual da nota como versão, se a última versão tiver mais de
 * VERSION_GAP_MINUTES (ou se `force`, ex.: antes de restaurar outra versão). Nota vazia
 * não vira versão. Ao gravar, apaga o que passou de 1 ano ou do teto por nota.
 */
export async function snapshotNote(userId: string, noteId: string, { force = false } = {}) {
  const gap = force ? sql`false` : sql`exists (
      select 1 from note_versions v
      where v.note_id = n.id and v.created_at > now() - make_interval(mins => ${VERSION_GAP_MINUTES})
    )`
  const inserted = await db.execute<{ id: string }>(sql`
    insert into note_versions (id, note_id, user_id, title, content, word_count)
    select ${newId()}, n.id, n.user_id, n.title, n.content, n.word_count
    from notes n
    where n.id = ${noteId} and n.user_id = ${userId} and n.deleted_at is null
      and (n.plain_text <> '' or n.content::text like '%"image"%')
      and not ${gap}
      and not exists (
        select 1 from note_versions last
        where last.note_id = n.id and last.content = n.content
          and last.created_at = (select max(created_at) from note_versions where note_id = n.id)
      )
    returning id
  `)
  if (inserted.length === 0) return false

  await db.execute(sql`
    delete from note_versions
    where note_id = ${noteId}
      and (
        created_at < now() - make_interval(days => ${PRO_HISTORY_DAYS})
        or id in (
          select id from note_versions where note_id = ${noteId}
          order by created_at desc offset ${MAX_VERSIONS_PER_NOTE}
        )
      )
  `)
  return true
}

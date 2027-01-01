import { and, eq, gte, isNotNull, isNull, ne, or } from 'drizzle-orm'

import { FEED_TOKEN_RE } from '@/features/tasks/calendar-feed'
import { calendarToIcs } from '@/features/tasks/ics'
import { db } from '@/server/db'
import { calendarFeeds, tasks } from '@/server/db/schema'
import { getPlanForUserId } from '@/server/plan'

/*
 * GET /cal/<token>.ics — calendário para assinar no Google Agenda, Apple ou Outlook.
 * Sem login: o token secreto é a chave. Eventos (dos últimos 6 meses em diante, e todos
 * os que repetem) e tarefas abertas com prazo. Sem Pro, o calendário vem vazio.
 */
export const dynamic = 'force-dynamic'

const notFound = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const token = file.endsWith('.ics') ? file.slice(0, -4) : file
  if (!FEED_TOKEN_RE.test(token)) return notFound()

  const [feed] = await db
    .select({ userId: calendarFeeds.userId, timezone: calendarFeeds.timezone })
    .from(calendarFeeds)
    .where(eq(calendarFeeds.token, token))
    .limit(1)
  if (!feed) return notFound()

  const isPro = (await getPlanForUserId(feed.userId)).tier === 'pro'
  const since = new Date(Date.now() - 183 * 86_400_000)
  const items = isPro
    ? await db
        .select()
        .from(tasks)
        .where(
          and(
            eq(tasks.userId, feed.userId),
            isNull(tasks.deletedAt),
            or(
              and(eq(tasks.kind, 'event'), isNotNull(tasks.startAt), or(isNotNull(tasks.recurrence), gte(tasks.startAt, since))),
              and(eq(tasks.kind, 'task'), isNotNull(tasks.dueAt), ne(tasks.status, 'done'))
            )
          )
        )
        .limit(3000)
    : []

  const body = calendarToIcs(items, { timezone: feed.timezone, name: isPro ? 'Tenohub' : 'Tenohub (assine o Pro para ver)' })
  return new Response(body, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="tenohub.ics"',
      'cache-control': 'private, max-age=900',
    },
  })
}

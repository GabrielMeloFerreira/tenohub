import { and, eq, sql } from 'drizzle-orm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as calendarFeed } from '@/app/cal/[file]/route'
import { createNote, setNoteShare, updateNoteContent } from '@/features/notes/server/actions'
import { getSharedNote } from '@/features/notes/server/queries'
import { sharedAccess } from '@/features/notes/server/share-access'
import { setShareOptions, unlockSharedNote } from '@/features/notes/server/share-actions'
import { getNoteVersion, listNoteVersions, saveVersionNow } from '@/features/notes/server/version-actions'
import { docFromTitleAndText } from '@/features/notes/utils'
import { createTask } from '@/features/tasks/server/actions'
import { disableCalendarFeed, enableCalendarFeed, getCalendarFeed } from '@/features/tasks/server/calendar-feed-actions'
import { createTemplate, deleteTemplate, listTemplates } from '@/features/templates/server/actions'
import { newId } from '@/lib/id'
import { db } from '@/server/db'
import { noteVersions, shareSettings, subscriptions } from '@/server/db/schema'
import { signInAs } from './auth-state'
import { ALICE, BOB, hasTestDb, resetDb } from './db'

// Cookies da página pública (senha do link), como o next/headers faria numa requisição.
const jar = vi.hoisted(() => new Map<string, string>())
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}))

const doc = docFromTitleAndText
const DAY = 86_400_000

async function makePro(userId = ALICE) {
  await db.insert(subscriptions).values({ userId, plan: 'pro', status: 'active' }).onConflictDoUpdate({
    target: subscriptions.userId,
    set: { plan: 'pro', status: 'active' },
  })
}

async function note(title = 'Nota', body = 'texto') {
  const id = newId()
  await createNote({ id, content: doc(title, body) })
  return id
}

describe.skipIf(!hasTestDb)('histórico de versões (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(ALICE)
  })

  it('guarda o que estava antes de salvar, no máximo uma por 10 minutos', async () => {
    const id = await note('Plano', 'versão 1')
    expect(await updateNoteContent({ id, baseVersion: 1, content: doc('Plano', 'versão 2') })).toMatchObject({ ok: true })
    expect(await updateNoteContent({ id, baseVersion: 2, content: doc('Plano', 'versão 3') })).toMatchObject({ ok: true })

    const list = await listNoteVersions({ noteId: id })
    expect(list).toMatchObject({ ok: true, olderHidden: 0 })
    if (!list.ok) throw new Error()
    expect(list.versions).toHaveLength(1)
    const version = await getNoteVersion({ noteId: id, versionId: list.versions[0].id })
    expect(version.ok && JSON.stringify(version.content)).toContain('versão 1')

    // Depois de 10 minutos, a próxima edição guarda outra.
    await db.update(noteVersions).set({ createdAt: new Date(Date.now() - 11 * 60_000) })
    await updateNoteContent({ id, baseVersion: 3, content: doc('Plano', 'versão 4') })
    const after = await listNoteVersions({ noteId: id })
    expect(after.ok && after.versions).toHaveLength(2)
  })

  it('grátis vê 7 dias; Pro vê 1 ano; ninguém vê versões de nota alheia', async () => {
    const id = await note()
    await saveVersionNow({ noteId: id, content: doc('Antiga', 'de um mês atrás') })
    await db.update(noteVersions).set({ createdAt: new Date(Date.now() - 30 * DAY) })
    await saveVersionNow({ noteId: id })

    const free = await listNoteVersions({ noteId: id })
    expect(free).toMatchObject({ ok: true, olderHidden: 1, isPro: false })
    if (!free.ok) throw new Error()
    expect(free.versions).toHaveLength(1)

    await makePro()
    const pro = await listNoteVersions({ noteId: id })
    expect(pro.ok && pro.versions).toHaveLength(2)

    signInAs(BOB)
    expect(await listNoteVersions({ noteId: id })).toMatchObject({ ok: false, code: 'not_found' })
    expect(await saveVersionNow({ noteId: id })).toMatchObject({ ok: false, code: 'not_found' })
  })
})

describe.skipIf(!hasTestDb)('link com senha e validade (integração)', () => {
  const token = 'AbCdEfGhIjKlMnOpQrStUv'
  beforeEach(async () => {
    await resetDb()
    jar.clear()
    signInAs(ALICE)
  })

  it('só Pro define; senha certa libera o link neste navegador; errar muito trava', async () => {
    const id = await note('Segredo', 'conteúdo')
    await setNoteShare({ id, shareToken: token })
    expect(await setShareOptions({ noteId: id, password: 'abcd' })).toMatchObject({ ok: false, code: 'forbidden' })

    await makePro()
    expect(await setShareOptions({ noteId: id, password: 'abcd' })).toMatchObject({ ok: true, hasPassword: true })
    const [row] = await db.select().from(shareSettings).where(eq(shareSettings.noteId, id))
    expect(row.passwordHash).toMatch(/^scrypt\$/)

    let shared = await getSharedNote(token)
    expect(await sharedAccess(token, shared!)).toBe('password')
    expect(await unlockSharedNote({ token, password: 'errada' })).toMatchObject({ ok: false, code: 'forbidden' })
    expect(await unlockSharedNote({ token, password: 'abcd' })).toEqual({ ok: true })
    expect(await sharedAccess(token, shared!)).toBe('ok')

    // Trocar a senha invalida quem já tinha entrado.
    await setShareOptions({ noteId: id, password: 'nova-senha' })
    shared = await getSharedNote(token)
    expect(await sharedAccess(token, shared!)).toBe('password')

    for (let i = 0; i < 10; i++) await unlockSharedNote({ token, password: 'x' })
    expect(await unlockSharedNote({ token, password: 'nova-senha' })).toMatchObject({ message: expect.stringContaining('Muitas tentativas') })
  })

  it('validade: depois da data o link não abre; parar de compartilhar apaga as opções', async () => {
    const id = await note()
    await setNoteShare({ id, shareToken: token })
    await makePro()
    expect(await setShareOptions({ noteId: id, expiresAt: new Date(Date.now() - 1000) })).toMatchObject({ code: 'invalid' })
    await setShareOptions({ noteId: id, expiresAt: new Date(Date.now() + DAY) })
    expect(await sharedAccess(token, (await getSharedNote(token))!)).toBe('ok')
    await db.update(shareSettings).set({ expiresAt: new Date(Date.now() - 1000) })
    expect(await sharedAccess(token, (await getSharedNote(token))!)).toBe('expired')

    await setNoteShare({ id, shareToken: null })
    expect(await db.select().from(shareSettings).where(eq(shareSettings.noteId, id))).toEqual([])
  })
})

describe.skipIf(!hasTestDb)('calendário em outros apps (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(ALICE)
  })

  const fetchFeed = (token: string) =>
    calendarFeed(new Request(`https://app.test/cal/${token}.ics`), { params: Promise.resolve({ file: `${token}.ics` }) })

  it('Pro cria o link; o .ics traz eventos e tarefas; gerar outro invalida o antigo', async () => {
    expect(await enableCalendarFeed({ timezone: 'America/Sao_Paulo' })).toMatchObject({ ok: false, code: 'forbidden' })
    await makePro()
    expect(await enableCalendarFeed({ timezone: 'Fuso/Inventado' })).toMatchObject({ ok: false, code: 'invalid' })
    const created = await enableCalendarFeed({ timezone: 'America/Sao_Paulo' })
    if (!created.ok) throw new Error(created.message)
    expect(await getCalendarFeed()).toEqual({ ok: true, token: created.token })

    await createTask({ id: newId(), title: 'Reunião geral', kind: 'event', startAt: new Date(Date.now() + DAY), dueAt: new Date(Date.now() + DAY + 3600_000) })
    await createTask({ id: newId(), title: 'Pagar conta', dueAt: new Date(Date.now() + 2 * DAY) })

    const res = await fetchFeed(created.token)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/calendar')
    const body = await res.text()
    expect(body).toContain('SUMMARY:Reunião geral')
    expect(body).toContain('SUMMARY:☐ Pagar conta')

    const rotated = await enableCalendarFeed({ timezone: 'America/Sao_Paulo', rotate: true })
    if (!rotated.ok) throw new Error()
    expect(rotated.token).not.toBe(created.token)
    expect((await fetchFeed(created.token)).status).toBe(404)

    // Sem Pro, o calendário continua respondendo, mas vazio.
    await db.delete(subscriptions)
    const empty = await (await fetchFeed(rotated.token)).text()
    expect(empty).toContain('assine o Pro')
    expect(empty).not.toContain('Reunião geral')

    await disableCalendarFeed()
    expect((await fetchFeed(rotated.token)).status).toBe(404)
  })

  it('token malformado é 404 sem ir ao banco', async () => {
    expect((await fetchFeed('curto')).status).toBe(404)
  })
})

describe.skipIf(!hasTestDb)('modelos (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(ALICE)
  })

  it('só Pro cria; lista e apaga só os próprios', async () => {
    const id = newId()
    const input = { id, kind: 'task' as const, name: 'Mudança', content: { title: 'Mudança', checklist: ['Caixas', 'Transportadora'] } }
    expect(await createTemplate(input)).toMatchObject({ ok: false, code: 'forbidden' })
    await makePro()
    expect(await createTemplate(input)).toEqual({ ok: true })
    expect(await createTemplate({ id: newId(), kind: 'note', name: 'Diário', content: doc('Diário', '') })).toEqual({ ok: true })
    expect(await createTemplate({ id: newId(), kind: 'task', name: ' ', content: { title: 'x', checklist: [] } })).toMatchObject({ code: 'invalid' })

    const list = await listTemplates()
    expect(list.ok && list.templates.map((t) => t.name)).toEqual(['Mudança', 'Diário'])

    signInAs(BOB)
    await deleteTemplate({ id })
    expect((await listTemplates()).ok && (await listTemplates())).toMatchObject({ templates: [] })
    signInAs(ALICE)
    const still = await listTemplates()
    expect(still.ok && still.templates).toHaveLength(2)
    await deleteTemplate({ id })
    const after = await listTemplates()
    expect(after.ok && after.templates).toHaveLength(1)
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

// Evita aviso de import não usado quando o banco de teste não está configurado.
void and
void sql

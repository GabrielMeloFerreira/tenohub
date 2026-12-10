import superjson from 'superjson'
import { beforeEach, describe, expect, it } from 'vitest'

import { GET as getNotes } from '@/app/api/notes/route'
import { createNote, trashNote } from '@/features/notes/server/actions'
import { docFromTitleAndText } from '@/features/notes/utils'
import { newId } from '@/lib/id'
import { signInAs } from './auth-state'
import { ALICE, BOB, hasTestDb, resetDb } from './db'

describe.skipIf(!hasTestDb)('rotas GET /api (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(null)
  })

  it('401 sem sessão', async () => {
    const res = await getNotes(new Request('http://localhost/api/notes'))
    expect(res.status).toBe(401)
  })

  it('devolve só as notas do usuário, com Date preservado', async () => {
    signInAs(ALICE)
    const id = newId()
    await createNote({ id, content: docFromTitleAndText('Minha', '') })
    signInAs(BOB)
    await createNote({ id: newId(), content: docFromTitleAndText('Do Bob', '') })

    signInAs(ALICE)
    const res = await getNotes(new Request('http://localhost/api/notes'))
    expect(res.headers.get('cache-control')).toBe('no-store')
    const body = superjson.parse<{ id: string; title: string; createdAt: Date }[]>(await res.text())
    expect(body.map((n) => n.title)).toEqual(['Minha'])
    expect(body[0].createdAt).toBeInstanceOf(Date)
  })

  it('?trash=1 devolve a lixeira', async () => {
    signInAs(ALICE)
    const id = newId()
    await createNote({ id, content: docFromTitleAndText('Lixo', '') })
    await trashNote({ id })
    const res = await getNotes(new Request('http://localhost/api/notes?trash=1'))
    const body = superjson.parse<{ id: string }[]>(await res.text())
    expect(body.map((n) => n.id)).toEqual([id])
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { GET as getImage } from '@/app/api/images/[id]/route'
import { imageSrc } from '@/features/images/constants'
import { createNote, deleteNoteForever, emptyTrash, trashNote } from '@/features/notes/server/actions'
import { docFromTitleAndText } from '@/features/notes/utils'
import { newId } from '@/lib/id'
import { signInAs } from './auth-state'
import { ALICE, hasTestDb, resetDb } from './db'

// Supabase Storage simulado: registra o que seria apagado e assina URLs.
const storage = vi.hoisted(() => ({
  removed: [] as string[][],
  signFails: false,
}))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    storage: {
      from: (bucket: string) => ({
        remove: async (paths: string[]) => {
          storage.removed.push(paths.map((p) => `${bucket}/${p}`))
          return { data: [], error: null }
        },
        createSignedUrl: async (path: string, seconds: number) =>
          storage.signFails
            ? { data: null, error: { message: 'Object not found' } }
            : { data: { signedUrl: `https://storage.test/${bucket}/${path}?expires=${seconds}` }, error: null },
      }),
    },
  }),
}))

function noteWithImages(title: string, ...ids: string[]) {
  const doc = docFromTitleAndText(title, '')
  doc.content!.push(...ids.map((id) => ({ type: 'image', attrs: { src: imageSrc(id) } })))
  return doc
}

const params = (id: string) => ({ params: Promise.resolve({ id }) })

describe.skipIf(!hasTestDb)('imagens das notas (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    storage.removed = []
    storage.signFails = false
    signInAs(ALICE)
  })

  it('excluir de vez apaga as imagens que só aquela nota usava', async () => {
    const [own, shared] = [newId(), newId()]
    const a = newId()
    const b = newId()
    await createNote({ id: a, content: noteWithImages('A', own, shared) })
    await createNote({ id: b, content: noteWithImages('B', shared) })

    await trashNote({ id: a })
    await deleteNoteForever({ id: a })
    // `shared` continua na nota B: só a outra sai do bucket.
    expect(storage.removed).toEqual([[`note-images/${ALICE}/${own}`]])
  })

  it('esvaziar a lixeira apaga as imagens das notas da lixeira', async () => {
    const img = newId()
    const a = newId()
    await createNote({ id: a, content: noteWithImages('A', img) })
    await trashNote({ id: a })
    await emptyTrash()
    expect(storage.removed).toEqual([[`note-images/${ALICE}/${img}`]])
  })

  it('nota sem imagens não chama o Storage', async () => {
    const a = newId()
    await createNote({ id: a, content: docFromTitleAndText('Só texto', 'oi') })
    await trashNote({ id: a })
    await deleteNoteForever({ id: a })
    expect(storage.removed).toEqual([])
  })

  it('GET /api/images/<id> redireciona para a URL assinada da pasta do usuário', async () => {
    const id = newId()
    const res = await getImage(new Request(`http://localhost/api/images/${id}`), params(id))
    expect(res.status).toBe(302)
    expect(res.headers.get('location')).toBe(`https://storage.test/note-images/${ALICE}/${id}?expires=3600`)
    expect(res.headers.get('cache-control')).toMatch(/^private/)
  })

  it('GET /api/images: 401 sem sessão, 404 para id inválido ou imagem inexistente', async () => {
    const id = newId()
    expect((await getImage(new Request('http://localhost/api/images/x'), params('../etc'))).status).toBe(404)

    storage.signFails = true
    expect((await getImage(new Request('http://localhost/api/images/x'), params(id))).status).toBe(404)

    signInAs(null)
    expect((await getImage(new Request('http://localhost/api/images/x'), params(id))).status).toBe(401)
  })
})

import { and, eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'

import {
  createFolder,
  deleteFolder,
  reorderFolders,
  updateFolder,
} from '@/features/folders/server/actions'
import { listFolders } from '@/features/folders/server/queries'
import {
  createNote,
  deleteNoteForever,
  emptyTrash,
  moveNote,
  restoreNote,
  setNoteFlags,
  trashNote,
  updateNoteContent,
} from '@/features/notes/server/actions'
import { listNotes, listTrashedNotes } from '@/features/notes/server/queries'
import { docFromTitleAndText } from '@/features/notes/utils'
import { addTagToNote, deleteTag, removeTagFromNote, renameTag } from '@/features/tags/server/actions'
import { listNoteTagLinks, listTags } from '@/features/tags/server/queries'
import { createTask, deleteTask, updateTask } from '@/features/tasks/server/actions'
import { listTasks } from '@/features/tasks/server/queries'
import { newId } from '@/lib/id'
import { db } from '@/server/db'
import { folders, notes } from '@/server/db/schema'
import { signInAs } from './auth-state'
import { ALICE, BOB, hasTestDb, resetDb } from './db'

const doc = docFromTitleAndText

async function noteRow(id: string) {
  const [row] = await db.select().from(notes).where(eq(notes.id, id))
  return row
}

async function aliceNote(title = 'Nota da Alice', body = 'conteúdo') {
  signInAs(ALICE)
  const id = newId()
  expect(await createNote({ id, content: doc(title, body) })).toEqual({ ok: true })
  return id
}

async function aliceFolder(name = 'Trabalho') {
  signInAs(ALICE)
  const id = newId()
  await createFolder({ id, name, color: 'blue' })
  return id
}

describe.skipIf(!hasTestDb)('Server Actions (integração)', () => {
  beforeEach(async () => {
    await resetDb()
    signInAs(null)
  })

  describe('autenticação', () => {
    it('sem sessão, nenhuma action roda', async () => {
      await expect(createNote({ id: newId(), content: doc('x', '') })).rejects.toThrow(/NEXT_REDIRECT/)
    })

    it('entrada inválida volta como falha, sem exceção', async () => {
      signInAs(ALICE)
      const result = await createNote({ id: 'não-é-uuid', content: doc('x', '') })
      expect(result).toMatchObject({ ok: false, code: 'invalid' })
    })
  })

  describe('notas', () => {
    it('cria derivando título, texto e contagem de palavras no servidor', async () => {
      const id = await aliceNote('Reunião', 'Discutir o orçamento')
      const row = await noteRow(id)
      expect(row).toMatchObject({ userId: ALICE, title: 'Reunião', wordCount: 4, version: 1 })
      expect(row.plainText).toBe('Reunião Discutir o orçamento')
    })

    it('retry atrasado do create não sobrescreve edições posteriores', async () => {
      const id = await aliceNote('Original', '')
      await updateNoteContent({ id, baseVersion: 1, content: doc('Editada', '') })
      await createNote({ id, content: doc('Original', '') })
      expect((await noteRow(id)).title).toBe('Editada')
    })

    it('create com id de nota alheia não toca na nota do outro usuário', async () => {
      const id = await aliceNote('Da Alice', '')
      signInAs(BOB)
      expect(await createNote({ id, content: doc('Do Bob', '') })).toEqual({ ok: true })
      expect(await noteRow(id)).toMatchObject({ userId: ALICE, title: 'Da Alice' })
    })

    it('create em pasta inexistente ou alheia cria sem pasta', async () => {
      const folderId = await aliceFolder()
      signInAs(BOB)
      const id = newId()
      await createNote({ id, content: doc('x', ''), folderId })
      expect((await noteRow(id)).folderId).toBeNull()
    })

    it('save avança a versão; versão base antiga é conflito com a versão atual', async () => {
      const id = await aliceNote('v1', '')
      expect(await updateNoteContent({ id, baseVersion: 1, content: doc('v2', '') })).toMatchObject({
        ok: true,
        version: 2,
      })
      const conflict = await updateNoteContent({ id, baseVersion: 1, content: doc('outra', '') })
      expect(conflict).toMatchObject({ ok: false, code: 'conflict' })
      expect('current' in conflict && conflict.current.title).toBe('v2')
      expect((await noteRow(id)).title).toBe('v2')
    })

    it('retry de um save que já entrou (mesmo conteúdo) não vira conflito', async () => {
      const id = await aliceNote('v1', '')
      const content = doc('v2', 'corpo')
      await updateNoteContent({ id, baseVersion: 1, content })
      expect(await updateNoteContent({ id, baseVersion: 1, content })).toMatchObject({
        ok: true,
        version: 2,
      })
    })

    it('ninguém edita, move ou apaga nota alheia', async () => {
      const id = await aliceNote()
      const bobFolder = newId()
      signInAs(BOB)
      await createFolder({ id: bobFolder, name: 'Bob', color: 'gray' })

      expect(await updateNoteContent({ id, baseVersion: 1, content: doc('hack', '') })).toMatchObject({
        code: 'not_found',
      })
      expect(await setNoteFlags({ id, isFavorite: true })).toMatchObject({ code: 'not_found' })
      expect(await moveNote({ id, folderId: bobFolder })).toMatchObject({ code: 'not_found' })
      expect(await trashNote({ id })).toMatchObject({ code: 'not_found' })
      await deleteNoteForever({ id })

      expect(await noteRow(id)).toMatchObject({ title: 'Nota da Alice', isFavorite: false, deletedAt: null, folderId: null })
    })

    it('não move nota própria para pasta de outro usuário', async () => {
      const id = await aliceNote()
      const bobFolder = newId()
      signInAs(BOB)
      await createFolder({ id: bobFolder, name: 'Bob', color: 'gray' })
      signInAs(ALICE)
      expect(await moveNote({ id, folderId: bobFolder })).toMatchObject({ code: 'not_found' })
      expect((await noteRow(id)).folderId).toBeNull()
    })

    it('favoritar/fixar não muda a versão do conteúdo', async () => {
      const id = await aliceNote()
      await setNoteFlags({ id, isFavorite: true, isPinned: true })
      expect(await noteRow(id)).toMatchObject({ isFavorite: true, isPinned: true, version: 1 })
    })

    it('lixeira: mover, restaurar, excluir de vez e esvaziar', async () => {
      const a = await aliceNote('A', '')
      const b = await aliceNote('B', '')
      const c = await aliceNote('C', '')

      await trashNote({ id: a })
      await trashNote({ id: b })
      expect((await listNotes(ALICE)).map((n) => n.title)).toEqual(['C'])
      expect((await listTrashedNotes(ALICE)).map((n) => n.title).sort()).toEqual(['A', 'B'])

      await restoreNote({ id: a })
      await deleteNoteForever({ id: c }) // fora da lixeira: não apaga
      expect(await noteRow(c)).toBeDefined()

      await deleteNoteForever({ id: b })
      expect(await noteRow(b)).toBeUndefined()

      await trashNote({ id: c })
      await emptyTrash()
      expect((await listNotes(ALICE)).map((n) => n.title)).toEqual(['A'])
      expect(await listTrashedNotes(ALICE)).toEqual([])
    })
  })

  describe('pastas', () => {
    it('contagem ignora notas na lixeira e de outros usuários', async () => {
      const folderId = await aliceFolder()
      const n1 = await aliceNote('1', '')
      const n2 = await aliceNote('2', '')
      await moveNote({ id: n1, folderId })
      await moveNote({ id: n2, folderId })
      await trashNote({ id: n2 })

      // Nota do Bob apontando para a pasta da Alice (escrita direto no banco).
      await db.insert(notes).values({ id: newId(), userId: BOB, folderId, title: 'bob' })

      const [folder] = await listFolders(ALICE)
      expect(folder.noteCount).toBe(1)
    })

    it('novas pastas vão para o fim; reordenar grava a posição', async () => {
      const a = await aliceFolder('A')
      const b = await aliceFolder('B')
      const c = await aliceFolder('C')
      expect((await listFolders(ALICE)).map((f) => f.name)).toEqual(['A', 'B', 'C'])

      await reorderFolders({ ids: [c, a, b] })
      expect((await listFolders(ALICE)).map((f) => f.name)).toEqual(['C', 'A', 'B'])
    })

    it('reordenar ignora pastas de outro usuário', async () => {
      const a = await aliceFolder('A')
      signInAs(BOB)
      await reorderFolders({ ids: [newId(), a] })
      const [row] = await db.select().from(folders).where(eq(folders.id, a))
      expect(row.position).toBe(0)
    })

    it('excluir a pasta deixa as notas sem pasta', async () => {
      const folderId = await aliceFolder()
      const id = await aliceNote()
      await moveNote({ id, folderId })
      await deleteFolder({ id: folderId })
      expect((await noteRow(id)).folderId).toBeNull()
      expect(await listFolders(ALICE)).toEqual([])
    })

    it('renomear/mudar cor só na própria pasta', async () => {
      const folderId = await aliceFolder('A')
      signInAs(BOB)
      expect(await updateFolder({ id: folderId, name: 'hack' })).toMatchObject({ code: 'not_found' })
      signInAs(ALICE)
      expect(await updateFolder({ id: folderId, name: 'Novo', color: 'red' })).toEqual({ ok: true })
      expect((await listFolders(ALICE))[0]).toMatchObject({ name: 'Novo', color: 'red' })
    })
  })

  describe('tags', () => {
    it('mesmo nome com outra caixa reaproveita a tag', async () => {
      const n1 = await aliceNote('1', '')
      const n2 = await aliceNote('2', '')
      const first = await addTagToNote({ noteId: n1, tagId: newId(), name: 'Work' })
      const second = await addTagToNote({ noteId: n2, tagId: newId(), name: '#work' })
      expect(second).toMatchObject({ ok: true, name: 'Work' })
      expect(first.ok && second.ok && first.tagId === second.tagId).toBe(true)
      expect(await listTags(ALICE)).toHaveLength(1)
      expect(await listNoteTagLinks(ALICE)).toHaveLength(2)
    })

    it('duas abas criando a mesma tag ao mesmo tempo não dá erro', async () => {
      const n1 = await aliceNote('1', '')
      const n2 = await aliceNote('2', '')
      const results = await Promise.all([
        addTagToNote({ noteId: n1, tagId: newId(), name: 'Ideias' }),
        addTagToNote({ noteId: n2, tagId: newId(), name: 'ideias' }),
      ])
      expect(results.every((r) => r.ok)).toBe(true)
      expect(await listTags(ALICE)).toHaveLength(1)
    })

    it('não marca nota alheia', async () => {
      const id = await aliceNote()
      signInAs(BOB)
      expect(await addTagToNote({ noteId: id, tagId: newId(), name: 'x' })).toMatchObject({
        code: 'not_found',
      })
      expect(await listTags(BOB)).toEqual([])
    })

    it('renomear para nome existente falha; excluir remove os vínculos', async () => {
      const id = await aliceNote()
      const a = await addTagToNote({ noteId: id, tagId: newId(), name: 'A' })
      const b = await addTagToNote({ noteId: id, tagId: newId(), name: 'B' })
      if (!a.ok || !b.ok) throw new Error('setup')

      expect(await renameTag({ id: b.tagId, name: 'a' })).toMatchObject({ code: 'invalid' })
      expect(await renameTag({ id: b.tagId, name: 'C' })).toEqual({ ok: true })

      await removeTagFromNote({ noteId: id, tagId: a.tagId })
      expect(await listNoteTagLinks(ALICE)).toEqual([{ noteId: id, tagId: b.tagId }])

      await deleteTag({ id: b.tagId })
      expect(await listNoteTagLinks(ALICE)).toEqual([])
      expect((await listTags(ALICE)).map((t) => t.name)).toEqual(['A'])
    })

    it('outro usuário não renomeia nem apaga a tag', async () => {
      const id = await aliceNote()
      const tag = await addTagToNote({ noteId: id, tagId: newId(), name: 'Minha' })
      if (!tag.ok) throw new Error('setup')
      signInAs(BOB)
      expect(await renameTag({ id: tag.tagId, name: 'hack' })).toMatchObject({ code: 'not_found' })
      await deleteTag({ id: tag.tagId })
      expect((await listTags(ALICE)).map((t) => t.name)).toEqual(['Minha'])
    })
  })

  describe('tarefas', () => {
    it('cria, muda status, prazo e exclui', async () => {
      signInAs(ALICE)
      const id = newId()
      const due = new Date(2026, 11, 25, 12)
      await createTask({ id, title: '  Comprar presentes ', dueAt: due, priority: 3 })
      expect(await listTasks(ALICE)).toMatchObject([
        { id, title: 'Comprar presentes', status: 'todo', priority: 3, completedAt: null },
      ])

      await updateTask({ id, status: 'doing' })
      expect((await listTasks(ALICE))[0]).toMatchObject({ status: 'doing', completedAt: null })

      await updateTask({ id, status: 'done', dueAt: null })
      const done = (await listTasks(ALICE))[0]
      expect(done).toMatchObject({ status: 'done', dueAt: null })
      expect(done.completedAt).toBeInstanceOf(Date)

      await updateTask({ id, status: 'todo' })
      expect((await listTasks(ALICE))[0].completedAt).toBeNull()

      await deleteTask({ id })
      expect(await listTasks(ALICE)).toEqual([])
    })

    it('quadro: ordem pela posição gravada', async () => {
      signInAs(ALICE)
      const ids = [newId(), newId(), newId()]
      await createTask({ id: ids[0], title: 'A', sortOrder: 1 })
      await createTask({ id: ids[1], title: 'B', sortOrder: 2 })
      await createTask({ id: ids[2], title: 'C', sortOrder: 3 })
      // Arrasta C para entre A e B, já em andamento.
      await updateTask({ id: ids[2], status: 'doing', sortOrder: 1.5 })
      expect((await listTasks(ALICE)).map((t) => `${t.title}:${t.status}`)).toEqual([
        'A:todo',
        'C:doing',
        'B:todo',
      ])
    })

    it('início depois do prazo é recusado, inclusive contra a data já salva', async () => {
      signInAs(ALICE)
      const id = newId()
      expect(
        await createTask({ id, title: 'x', startAt: new Date(2026, 0, 10), dueAt: new Date(2026, 0, 5) })
      ).toMatchObject({ code: 'invalid' })

      await createTask({ id, title: 'x', dueAt: new Date(2026, 0, 5) })
      expect(await updateTask({ id, startAt: new Date(2026, 0, 10) })).toMatchObject({ code: 'invalid' })
      expect(await updateTask({ id, startAt: new Date(2026, 0, 2) })).toEqual({ ok: true })
    })

    it('prioridade e status fora da faixa são recusados', async () => {
      signInAs(ALICE)
      expect(await createTask({ id: newId(), title: 'x', priority: 9 })).toMatchObject({ code: 'invalid' })
      expect(
        await createTask({ id: newId(), title: 'x', status: 'arquivada' as 'todo' })
      ).toMatchObject({ code: 'invalid' })
    })

    it('não vincula a nota alheia nem mexe em tarefa alheia', async () => {
      const noteId = await aliceNote()
      const taskId = newId()
      await createTask({ id: taskId, title: 'da Alice' })

      signInAs(BOB)
      expect(await createTask({ id: newId(), title: 'x', noteId })).toMatchObject({ code: 'not_found' })
      expect(await updateTask({ id: taskId, status: 'done' })).toMatchObject({ code: 'not_found' })
      await deleteTask({ id: taskId })

      signInAs(ALICE)
      expect(await listTasks(ALICE)).toMatchObject([{ id: taskId, status: 'todo' }])
      const otherNote = newId()
      signInAs(BOB)
      await createNote({ id: otherNote, content: doc('do Bob', '') })
      signInAs(ALICE)
      expect(await updateTask({ id: taskId, noteId: otherNote })).toMatchObject({ code: 'not_found' })
    })
  })

  it('consultas filtram sempre pelo usuário', async () => {
    await aliceNote()
    await aliceFolder()
    signInAs(BOB)
    expect(await listNotes(BOB)).toEqual([])
    expect(await listFolders(BOB)).toEqual([])
    const [row] = await db.select().from(notes).where(and(eq(notes.userId, ALICE)))
    expect(row).toBeDefined()
  })
})

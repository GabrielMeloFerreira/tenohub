import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type { JSONContent } from '@tiptap/react'

/*
 * Fonte da verdade do banco. Os tipos de domínio das features derivam daqui
 * (typeof notes.$inferSelect) através da fachada em features/[feature]/types.ts.
 *
 * userId referencia auth.users.id (schema gerenciado pelo Supabase). Não declaramos
 * FK no Drizzle para não tentar gerenciar o schema auth; a integridade fica por conta
 * do filtro por userId na camada de servidor, com o RLS (auth.uid()) como segunda
 * barreira para acessos pelo SDK do Supabase.
 *
 * IDs nunca têm default: são gerados no cliente (src/lib/id.ts) para permitir criação
 * offline. Ver a seção "Sincronização" do README.
 */

export const folders = pgTable(
  'folders',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    name: text('name').notNull(),
    color: text('color').notNull().default('gray'),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [index('folders_user_position_idx').on(t.userId, t.position)]
)

export const notes = pgTable(
  'notes',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    folderId: uuid('folder_id').references(() => folders.id, { onDelete: 'set null' }),
    title: text('title').notNull().default(''),
    content: jsonb('content').$type<JSONContent>().notNull().default({}),
    // Texto puro extraído do content. Redundante de propósito: permite buscar no banco
    // sem parsear jsonb. Preenchido no servidor ao salvar.
    plainText: text('plain_text').notNull().default(''),
    wordCount: integer('word_count').notNull().default(0),
    isPinned: boolean('is_pinned').notNull().default(false),
    isFavorite: boolean('is_favorite').notNull().default(false),
    // Versão do conteúdo, incrementada a cada save. O cliente envia a versão em que a
    // edição se baseou; se o banco estiver em outra, houve edição concorrente (conflito).
    version: integer('version').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    // Listagem padrão: notas de um usuario, mais recentes primeiro, exceto lixeira.
    index('notes_user_updated_idx')
      .on(t.userId, t.updatedAt.desc())
      .where(sql`${t.deletedAt} is null`),
    index('notes_user_folder_idx')
      .on(t.userId, t.folderId)
      .where(sql`${t.deletedAt} is null`),
  ]
)

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    name: text('name').notNull(),
  },
  // Único sem diferenciar maiúsculas: "Work" e "work" são a mesma tag.
  (t) => [uniqueIndex('tags_user_name_idx').on(t.userId, sql`lower(${t.name})`)]
)

export const noteTags = pgTable(
  'note_tags',
  {
    noteId: uuid('note_id')
      .notNull()
      .references(() => notes.id, { onDelete: 'cascade' }),
    tagId: uuid('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.noteId, t.tagId] })]
)

export const tasks = pgTable(
  'tasks',
  {
    id: uuid('id').primaryKey(),
    userId: uuid('user_id').notNull(),
    noteId: uuid('note_id').references(() => notes.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    // 'todo' | 'doing' | 'done' — as colunas do quadro.
    status: text('status').$type<'todo' | 'doing' | 'done'>().notNull().default('todo'),
    // 0 sem, 1 baixa, 2 média, 3 alta, 4 urgente.
    priority: integer('priority').notNull().default(0),
    // Ordem dentro da coluna do quadro (fracionária: mover não renumera as outras).
    sortOrder: doublePrecision('sort_order').notNull().default(0),
    startAt: timestamp('start_at', { withTimezone: true }),
    dueAt: timestamp('due_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    index('tasks_user_idx').on(t.userId),
    index('tasks_user_due_idx')
      .on(t.userId, t.dueAt)
      .where(sql`${t.deletedAt} is null`),
    check('tasks_status_check', sql`${t.status} in ('todo', 'doing', 'done')`),
    check('tasks_priority_check', sql`${t.priority} between 0 and 4`),
  ]
)

/**
 * Preferências do usuário que acompanham a conta (aparência). Um JSON validado pelo
 * Zod em features/appearance: novas opções não exigem migration.
 */
export const userPreferences = pgTable('user_preferences', {
  userId: uuid('user_id').primaryKey(),
  appearance: jsonb('appearance').$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

/*
 * Agnóstica ao gateway de propósito. externalId + provider guardam a referência de
 * quem processa o pagamento; a escolha do gateway não força migração.
 */
export const subscriptions = pgTable('subscriptions', {
  userId: uuid('user_id').primaryKey(),
  status: text('status').notNull().default('inactive'),
  plan: text('plan').notNull().default('free'),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
  provider: text('provider'),
  externalId: text('external_id'),
})

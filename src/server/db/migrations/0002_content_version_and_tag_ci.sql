-- Versão do conteúdo da nota, usada para detectar edição concorrente entre dispositivos.
ALTER TABLE "notes" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint

-- Tags passam a ser únicas sem diferenciar maiúsculas ("Work" = "work").
-- Antes de criar o índice, junta as duplicadas que já existam: fica a de menor id,
-- os vínculos das outras são repontados para ela e as outras são apagadas.
CREATE TEMP TABLE "tag_merge" AS
SELECT t.id AS dup_id, k.keep_id
FROM "tags" t
JOIN (
  SELECT user_id, lower(name) AS lname, min(id::text)::uuid AS keep_id
  FROM "tags"
  GROUP BY user_id, lower(name)
  HAVING count(*) > 1
) k ON k.user_id = t.user_id AND k.lname = lower(t.name)
WHERE t.id <> k.keep_id;--> statement-breakpoint
INSERT INTO "note_tags" (note_id, tag_id)
SELECT nt.note_id, m.keep_id
FROM "note_tags" nt
JOIN "tag_merge" m ON m.dup_id = nt.tag_id
ON CONFLICT DO NOTHING;--> statement-breakpoint
DELETE FROM "tags" WHERE id IN (SELECT dup_id FROM "tag_merge");--> statement-breakpoint
DROP INDEX "tags_user_name_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "tags_user_name_idx" ON "tags" USING btree ("user_id",lower("name"));--> statement-breakpoint
DROP TABLE "tag_merge";--> statement-breakpoint

CREATE INDEX "tasks_user_due_idx" ON "tasks" USING btree ("user_id","due_at") WHERE "tasks"."deleted_at" is null;

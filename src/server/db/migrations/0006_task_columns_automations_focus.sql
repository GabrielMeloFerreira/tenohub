CREATE TABLE "focus_sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"task_id" uuid,
	"minutes" integer NOT NULL,
	"ended_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "focus_sessions_minutes_check" CHECK ("focus_sessions"."minutes" between 1 and 240)
);
--> statement-breakpoint
CREATE TABLE "task_automations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"trigger" jsonb NOT NULL,
	"action" jsonb NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_columns" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT 'gray' NOT NULL,
	"category" text DEFAULT 'todo' NOT NULL,
	"position" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "task_columns_category_check" CHECK ("task_columns"."category" in ('todo', 'doing', 'done'))
);
--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "column_id" uuid;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "checklist" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "focus_minutes" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "focus_sessions_user_ended_idx" ON "focus_sessions" USING btree ("user_id","ended_at");--> statement-breakpoint
CREATE INDEX "task_automations_user_idx" ON "task_automations" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "task_columns_user_idx" ON "task_columns" USING btree ("user_id","position");--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_column_id_task_columns_id_fk" FOREIGN KEY ("column_id") REFERENCES "public"."task_columns"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Quem já tem tarefas ganha as 3 colunas padrão, e cada tarefa vai para a coluna do
-- seu status. Usuários novos recebem as colunas na primeira visita (ensureDefaultColumns).
INSERT INTO "task_columns" ("id", "user_id", "name", "color", "category", "position")
SELECT gen_random_uuid(), u.user_id, c.name, c.color, c.category, c.position
FROM (SELECT DISTINCT "user_id" FROM "tasks") u
CROSS JOIN (VALUES
  ('A fazer', 'gray', 'todo', 1),
  ('Em andamento', 'blue', 'doing', 2),
  ('Concluída', 'green', 'done', 3)
) AS c(name, color, category, position);--> statement-breakpoint
UPDATE "tasks" t SET "column_id" = c."id"
FROM "task_columns" c
WHERE c."user_id" = t."user_id" AND c."category" = t."status";--> statement-breakpoint
-- RLS como nas outras tabelas.
ALTER TABLE "task_columns" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "task_automations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "focus_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "task_columns_owner" ON "task_columns"
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);--> statement-breakpoint
CREATE POLICY "task_automations_owner" ON "task_automations"
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);--> statement-breakpoint
CREATE POLICY "focus_sessions_owner" ON "focus_sessions"
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

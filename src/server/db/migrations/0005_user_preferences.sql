CREATE TABLE "user_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"appearance" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- RLS como nas outras tabelas: cada usuário só vê as próprias preferências.
ALTER TABLE "user_preferences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "user_preferences_owner" ON "user_preferences"
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

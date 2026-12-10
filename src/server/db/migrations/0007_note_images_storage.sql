-- Imagens das notas no Supabase Storage: bucket privado "note-images".
-- Caminho de cada arquivo: <user_id>/<id da imagem>. Cada usuário só lê, envia e apaga
-- dentro da própria pasta. Tamanho máximo e tipos aceitos valem no próprio bucket.
--
-- Fora do Supabase (banco dos testes e do CI) não existe o schema "storage": nada é
-- feito. Sem permissão para mexer no Storage, avisa e segue (configurar pelo painel,
-- ver README › Imagens).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'storage') THEN
    RAISE NOTICE 'Schema storage inexistente (fora do Supabase): bucket de imagens não criado.';
    RETURN;
  END IF;

  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES (
    'note-images',
    'note-images',
    false,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/gif', 'image/webp']
  )
  ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

  DROP POLICY IF EXISTS "note_images_select_own" ON storage.objects;
  CREATE POLICY "note_images_select_own" ON storage.objects
    FOR SELECT TO authenticated
    USING (bucket_id = 'note-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

  DROP POLICY IF EXISTS "note_images_insert_own" ON storage.objects;
  CREATE POLICY "note_images_insert_own" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'note-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

  DROP POLICY IF EXISTS "note_images_delete_own" ON storage.objects;
  CREATE POLICY "note_images_delete_own" ON storage.objects
    FOR DELETE TO authenticated
    USING (bucket_id = 'note-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
EXCEPTION WHEN insufficient_privilege THEN
  RAISE WARNING 'Sem permissão para configurar o Storage: crie o bucket "note-images" e as regras pelo painel do Supabase (README › Imagens).';
END $$;

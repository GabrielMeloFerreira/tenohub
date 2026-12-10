import { isImageId } from '@/features/images/constants'
import { signedImageUrl } from '@/features/images/server/storage'
import { getCurrentUser } from '@/server/auth'

/** Validade da URL assinada; o redirecionamento fica em cache um pouco menos que isso. */
const SIGNED_SECONDS = 60 * 60
const REDIRECT_CACHE_SECONDS = 50 * 60

/**
 * GET /api/images/<id> — a imagem de uma nota, só para o dono.
 *
 * O caminho no bucket é <id do usuário logado>/<id>: um id de outra pessoa simplesmente
 * não é encontrado. Redireciona para uma URL assinada do Supabase Storage (o arquivo não
 * passa pelo servidor do app).
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isImageId(id)) return new Response('Not found', { status: 404 })

  const user = await getCurrentUser()
  if (!user) return new Response('Unauthorized', { status: 401, headers: { 'cache-control': 'no-store' } })

  const url = await signedImageUrl(user.id, id.toLowerCase(), SIGNED_SECONDS)
  if (!url) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })

  return new Response(null, {
    status: 302,
    headers: { location: url, 'cache-control': `private, max-age=${REDIRECT_CACHE_SECONDS}` },
  })
}

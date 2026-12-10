import 'server-only'

import type { User } from '@supabase/supabase-js'
import superjson from 'superjson'

import { getCurrentUser } from '@/server/auth'

/*
 * Helpers dos Route Handlers de leitura (GET /api/...).
 *
 * As leituras não usam Server Actions porque o cliente do Next executa Server Actions
 * uma de cada vez: um refetch ficaria na fila atrás dos saves. Rotas GET rodam em
 * paralelo. A resposta vai em superjson para preservar Date (o cache do cliente também
 * é serializado com superjson).
 */

export function superjsonResponse(data: unknown, init?: ResponseInit) {
  return new Response(superjson.stringify(data), {
    ...init,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      ...init?.headers,
    },
  })
}

/** Envolve um handler GET: 401 sem sessão, senão chama com o usuário. */
export function withUser(handler: (user: User, request: Request) => Promise<unknown>) {
  return async (request: Request) => {
    const user = await getCurrentUser()
    if (!user) return superjsonResponse({ error: 'unauthorized' }, { status: 401 })
    return superjsonResponse(await handler(user, request))
  }
}

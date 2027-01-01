import type { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/middleware'

/** Next 16: `proxy` substitui a convenção antiga `middleware`. */
export async function proxy(request: NextRequest) {
  return updateSession(request)
}

export const config = {
  /*
   * Roda em tudo exceto assets estáticos e imagens. Ajuste a lista se adicionar
   * outros arquivos públicos que não precisam passar pela renovação de sessão.
   */
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline\\.html|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}

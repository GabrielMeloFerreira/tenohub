import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { SITE_HEADER, SITE_PATH, showsSite } from '@/features/site/visit'

/**
 * Renova a sessão do Supabase a cada requisição e protege a área logada.
 *
 * IMPORTANTE: sempre retornar o `supabaseResponse` intacto. Recriar a resposta sem
 * copiar os cookies que o Supabase setou aqui dessincroniza o token entre navegador e
 * servidor e derruba o usuário de forma intermitente.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  // Antes do getUser: uma sessão vencida é apagada da requisição durante a renovação.
  const cookieNames = request.cookies.getAll().map((c) => c.name)

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Não colocar lógica entre createServerClient e getUser: mantém o token fresco.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/signup')
  // /s/<token>: nota compartilhada por link, aberta sem conta.
  const isPublicRoute =
    isAuthPage ||
    pathname.startsWith('/auth') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/s/') ||
    pathname === SITE_PATH ||
    pathname.startsWith('/api/cron/') ||
    pathname.startsWith('/api/webhooks/') ||
    pathname === '/api/health'

  // Rotas de dados respondem 401 em vez de redirecionar: quem chama é o fetch do
  // cliente, que trata o 401 indo para o login.
  // /api/cron/*, /api/webhooks/* e /api/health: chamados por serviços, sem sessão (cron e
  // webhook conferem o próprio segredo; health não expõe dado nenhum).
  const serviceRoute =
    pathname.startsWith('/api/cron/') || pathname.startsWith('/api/webhooks/') || pathname === '/api/health'
  if (!user && pathname.startsWith('/api/') && !serviceRoute) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }

  // Visita nova em "/" → o site de apresentação, no mesmo endereço.
  if (!user && showsSite(request.nextUrl, cookieNames)) {
    const url = request.nextUrl.clone()
    url.pathname = SITE_PATH
    const siteResponse = NextResponse.rewrite(url, { request })
    supabaseResponse.cookies.getAll().forEach((cookie) => siteResponse.cookies.set(cookie))
    siteResponse.headers.set(SITE_HEADER, '1')
    return siteResponse
  }

  // Sem usuário e fora das rotas públicas → manda para o login.
  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Já logado tentando ver login/signup → manda para o app.
  if (user && isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

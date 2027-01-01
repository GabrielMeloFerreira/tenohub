/*
 * Quem vê o quê em "/": o app (logado), o login ou o site de apresentação.
 * Usado pelo proxy (lib/supabase/middleware.ts) quando não há usuário.
 */

/** Rota da página de apresentação. Em "/" ela aparece por reescrita, sem mudar o endereço. */
export const SITE_PATH = '/conheca'

/** Marca a resposta de "/" que é o site, para o service worker não guardá-la como o app. */
export const SITE_HEADER = 'x-tenohub-site'

/**
 * Parâmetros que só fazem sentido para quem já tem conta: atalhos do app instalado e
 * lembretes (AppShell › openFromUrl), volta do Stripe e links de e-mail do Supabase que
 * caem em "/" quando o endereço de retorno não está na lista do projeto.
 */
const APP_PARAMS = ['app', 'tela', 'acao', 'nota', 'tarefa', 'checkout', 'code', 'error', 'error_description']

/** Cookie de sessão do Supabase (pode vir em pedaços: .0, .1…). */
const SESSION_COOKIE = /^sb-.+-auth-token(\.\d+)?$/

/**
 * true: visita nova em "/" → mostra o site. false: segue o caminho de quem já usa o app
 * (login), porque o link é do app ou porque o navegador tem uma sessão que venceu.
 */
export function showsSite(url: { pathname: string; searchParams: URLSearchParams }, cookieNames: string[]): boolean {
  if (url.pathname !== '/') return false
  if (APP_PARAMS.some((param) => url.searchParams.has(param))) return false
  return !cookieNames.some((name) => SESSION_COOKIE.test(name))
}

/**
 * Destino pós-login vindo da query string (?next=). Só aceita caminhos relativos do
 * próprio site: "//evil.com" e "/\evil.com" seriam interpretados como outro domínio
 * (open redirect).
 */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return '/'
  }
  return next
}

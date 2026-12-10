import superjson from 'superjson'

/** Erro HTTP de uma leitura em /api. */
export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`Falha ao carregar dados (${status}).`)
    this.name = 'ApiError'
  }
}

/**
 * GET em uma rota de leitura (/api/...). As rotas respondem em superjson para manter
 * Date como Date. Sem sessão (401), manda para o login.
 */
export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { signal, headers: { accept: 'application/json' } })
  if (res.status === 401) {
    // Fora de componente (sem router) e de propósito com recarga: descarta o estado em memória.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login')
    throw new ApiError(401)
  }
  if (!res.ok) throw new ApiError(res.status)
  return superjson.parse<T>(await res.text())
}

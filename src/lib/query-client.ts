import { MutationCache, QueryClient } from '@tanstack/react-query'

import { ActionError } from './action-result'
import { toast } from './toast'

/** Máximo de tentativas de uma escrita que falhou por rede ou servidor fora do ar. */
const MAX_WRITE_RETRIES = 8

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: {
      /** A própria mutation avisa o usuário sobre os erros dela. */
      handlesErrors?: boolean
      /** Texto do aviso genérico de erro. */
      errorMessage?: string
    }
  }
}

export function makeQueryClient() {
  return new QueryClient({
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        if (mutation.meta?.handlesErrors) return
        if (error instanceof ActionError) {
          toast(error.message, { type: 'error' })
          return
        }
        toast(mutation.meta?.errorMessage ?? 'Não foi possível salvar a alteração.', {
          type: 'error',
          description: 'Verifique sua conexão e tente de novo.',
        })
      },
    }),
    defaultOptions: {
      queries: {
        // Curto de propósito: voltar para a aba busca o que mudou em outros dispositivos.
        // Seguro porque o refetch junta com o que ainda não sincronizou (sync/merge.ts).
        staleTime: 10 * 1000,
        retry: 2,
        refetchOnWindowFocus: true,
      },
      mutations: {
        // Um único escopo para todas as escritas: o TanStack executa uma de cada vez,
        // na ordem em que foram feitas (inclusive ao retomar a fila offline, que por
        // padrão roda em paralelo). Garante, por exemplo, que a nota é criada antes do
        // primeiro save, e que um save antigo re-tentado não sobrescreve um mais novo.
        // Não custa desempenho: o Next já envia Server Actions uma de cada vez.
        scope: { id: 'sync' },
        // Erro de negócio (ActionError) não melhora tentando de novo; rede sim.
        retry: (failureCount, error) =>
          !(error instanceof ActionError) && failureCount < MAX_WRITE_RETRIES,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30_000),
      },
    },
  })
}

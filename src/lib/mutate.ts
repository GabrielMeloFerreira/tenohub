import { MutationObserver, type MutationKey, type QueryClient } from '@tanstack/react-query'

/**
 * Dispara uma mutation registrada com `setMutationDefaults`, sem precisar de hook.
 *
 * As mutations deste app vivem nos defaults do QueryClient (é o que permite retomá-las
 * depois de recarregar a página). Disparar fora de hook também faz o save continuar
 * mesmo que o componente que pediu já tenha sido desmontado.
 */
export function mutate<TVariables>(
  qc: QueryClient,
  mutationKey: MutationKey,
  variables: TVariables
): Promise<unknown> {
  const observer = new MutationObserver<unknown, Error, TVariables>(qc, { mutationKey })
  // Erros já são tratados nos callbacks da mutation (rollback + aviso).
  return observer.mutate(variables).catch(() => undefined)
}

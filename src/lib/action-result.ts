import type { z } from 'zod'

/*
 * Contrato de retorno das Server Actions.
 *
 * Erros esperados (entrada inválida, registro inexistente, conflito de edição) voltam
 * como valor, não como exceção: em produção o Next troca a mensagem de exceções lançadas
 * no servidor por um texto genérico, e o cliente precisa saber o motivo para decidir se
 * vale tentar de novo. Exceções ficam para falhas de infraestrutura (rede, banco fora),
 * que o TanStack Query re-tenta.
 */

/** `unavailable`: o recurso ainda não está disponível (ex.: pagamento do Pro). */
export type ActionFailureCode = 'invalid' | 'not_found' | 'conflict' | 'forbidden' | 'unavailable'

export type ActionFailure = { ok: false; code: ActionFailureCode; message: string }

export type ActionResult<T extends object = object> = ({ ok: true } & T) | ActionFailure

export function ok(): { ok: true }
export function ok<T extends object>(data: T): { ok: true } & T
export function ok(data: object = {}) {
  return { ok: true as const, ...data }
}

export function fail(code: ActionFailureCode, message: string): ActionFailure {
  return { ok: false, code, message }
}

/** Valida a entrada de uma action. Devolve os dados ou a falha pronta para retornar. */
export function parseInput<S extends z.ZodType>(
  schema: S,
  input: unknown
): { success: true; data: z.output<S> } | { success: false; failure: ActionFailure } {
  const parsed = schema.safeParse(input)
  if (parsed.success) return { success: true, data: parsed.data }
  const message = parsed.error.issues[0]?.message ?? 'Dados inválidos.'
  return { success: false, failure: fail('invalid', message) }
}

/** Falha de negócio vinda do servidor. Não deve ser re-tentada. */
export class ActionError<P = unknown> extends Error {
  readonly code: ActionFailureCode
  readonly payload: P | undefined

  constructor(failure: ActionFailure, payload?: P) {
    super(failure.message)
    this.name = 'ActionError'
    this.code = failure.code
    this.payload = payload
  }
}

/** Converte o resultado de uma action em valor ou exceção (para usar em mutationFn). */
export function unwrap<R extends { ok: boolean }>(result: R): Extract<R, { ok: true }> {
  if (!result.ok) throw new ActionError(result as unknown as ActionFailure, result)
  return result as Extract<R, { ok: true }>
}

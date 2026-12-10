/** Usuário "logado" nas actions durante os testes (ver test/setup.ts). */
export const authState: { userId: string | null } = { userId: null }

export function signInAs(userId: string | null) {
  authState.userId = userId
}

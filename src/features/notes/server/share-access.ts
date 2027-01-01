import 'server-only'

import { createHash } from 'node:crypto'
import { cookies } from 'next/headers'

/*
 * Acesso à nota compartilhada com as opções Pro (senha e validade). Depois da senha
 * certa, um cookie só deste link (path /s/<token>) libera a página e as imagens. O valor
 * deriva do hash da senha: trocar a senha invalida quem já tinha entrado.
 */

export const SHARE_COOKIE_DAYS = 30

export const shareCookieName = (token: string) => `tsh_${token}`

export function shareCookieValue(token: string, passwordHash: string) {
  return createHash('sha256').update(`${passwordHash}:${token}`).digest('hex')
}

export type SharedAccess = 'ok' | 'expired' | 'password'

/** O que quem abriu o link pode ver agora. */
export async function sharedAccess(
  token: string,
  note: { passwordHash: string | null; expiresAt: Date | null }
): Promise<SharedAccess> {
  if (note.expiresAt && note.expiresAt.getTime() <= Date.now()) return 'expired'
  if (!note.passwordHash) return 'ok'
  const given = (await cookies()).get(shareCookieName(token))?.value
  return given === shareCookieValue(token, note.passwordHash) ? 'ok' : 'password'
}

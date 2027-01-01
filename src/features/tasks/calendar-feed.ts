/** Link do calendário .ics (compartilhado entre servidor e tela). */

/** 32 bytes aleatórios em base64url. */
export const FEED_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/

export function feedPath(token: string) {
  return `/cal/${token}.ics`
}

export function isValidTimezone(tz: string) {
  if (!tz || tz.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

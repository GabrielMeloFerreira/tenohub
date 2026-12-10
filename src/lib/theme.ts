/*
 * Tema claro/escuro/sistema. A escolha fica no localStorage; um script inline no <head>
 * (themeScript, usado em app/layout.tsx) aplica a classe antes da pintura, sem piscar.
 */

export type Theme = 'dark' | 'light' | 'system'

const KEY = 'tenohub-theme'
const EVENT = 'tenohub-theme-change'
const DEFAULT_THEME: Theme = 'dark'

export function getTheme(): Theme {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'system' || value === 'dark' ? value : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

function prefersDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function applyTheme(theme: Theme = getTheme()) {
  const dark = theme === 'dark' || (theme === 'system' && prefersDark())
  document.documentElement.classList.toggle('dark', dark)
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // modo privado sem storage: aplica só nesta sessão
  }
  applyTheme(theme)
  window.dispatchEvent(new Event(EVENT))
}

/** Para useSyncExternalStore: muda quando o tema ou a preferência do sistema mudam. */
export function subscribeTheme(callback: () => void) {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const onSystemChange = () => {
    if (getTheme() === 'system') applyTheme('system')
    callback()
  }
  window.addEventListener(EVENT, callback)
  window.addEventListener('storage', callback)
  media.addEventListener('change', onSystemChange)
  return () => {
    window.removeEventListener(EVENT, callback)
    window.removeEventListener('storage', callback)
    media.removeEventListener('change', onSystemChange)
  }
}

export const themeScript = `(function(){try{var t=localStorage.getItem('${KEY}')||'${DEFAULT_THEME}';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`

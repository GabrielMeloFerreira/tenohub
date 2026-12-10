/*
 * Instalação do PWA. O Chrome/Edge/Android avisam que o app pode ser instalado com o
 * evento `beforeinstallprompt`; guardamos o evento para o botão "Instalar". No iPhone
 * não existe esse evento: lá a instalação é pelo menu Compartilhar do Safari.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: InstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export type InstallState = 'installed' | 'available' | 'ios' | 'unsupported'

let snapshot: InstallState = 'unsupported'

function compute(): InstallState {
  if (typeof window === 'undefined') return 'unsupported'
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (installed || standalone) return 'installed'
  if (deferred) return 'available'
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return 'ios'
  return 'unsupported'
}

function refresh() {
  snapshot = compute()
  notify()
}

/** Chamar uma vez, cedo (o evento chega logo após o carregamento). */
export function setupInstallListeners() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallPromptEvent
    refresh()
  })
  window.addEventListener('appinstalled', () => {
    installed = true
    deferred = null
    refresh()
  })
  refresh()
}

export const installStore = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
  get: () => snapshot,
  getServer: (): InstallState => 'unsupported',
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false
  await deferred.prompt()
  const { outcome } = await deferred.userChoice
  deferred = null
  refresh()
  return outcome === 'accepted'
}

/** Registra o service worker (só em produção: em desenvolvimento ele atrapalharia o hot reload). */
export function registerServiceWorker() {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
}

/** Logout: a página guardada para uso offline tem notas do usuário. */
export async function clearOfflineShell() {
  try {
    navigator.serviceWorker?.controller?.postMessage('clear-user-cache')
    if ('caches' in window) await caches.delete('tenohub-shell-v1')
  } catch {
    // sem cache: nada a limpar
  }
}

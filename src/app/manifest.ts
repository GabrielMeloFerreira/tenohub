import type { MetadataRoute } from 'next'

/** Manifesto do PWA: nome, ícones e atalhos do app instalado (Android, desktop, iOS). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Tenohub',
    short_name: 'Tenohub',
    description: 'Suas notas e tarefas, organizadas e sincronizadas — mesmo offline.',
    lang: 'pt-BR',
    dir: 'ltr',
    // ?app=1: sem sessão, o app instalado abre no login, e não no site de apresentação.
    start_url: '/?app=1',
    scope: '/',
    display: 'standalone',
    display_override: ['window-controls-overlay', 'standalone'],
    orientation: 'any',
    background_color: '#1a1612',
    theme_color: '#1a1612',
    categories: ['productivity', 'utilities'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Atalhos ao pressionar/clicar com o botão direito no ícone do app.
    shortcuts: [
      { name: 'Nova nota', url: '/?acao=nova-nota', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Tarefas', url: '/?tela=tarefas', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Calendário', url: '/?tela=calendario', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}

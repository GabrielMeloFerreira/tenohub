'use client'

/** Último recurso: erro no layout raiz (substitui o <html> inteiro). */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0 }}>
        <div style={{ textAlign: 'center', maxWidth: 360, padding: 16 }}>
          <h1 style={{ fontSize: 20 }}>Algo deu errado</h1>
          <p style={{ color: '#666', fontSize: 14 }}>Recarregue a página para continuar.</p>
          <button type="button" onClick={reset} style={{ padding: '8px 12px', cursor: 'pointer' }}>
            Tentar de novo
          </button>
        </div>
      </body>
    </html>
  )
}

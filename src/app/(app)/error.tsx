'use client'

import { useEffect } from 'react'

/** Erro inesperado ao renderizar a área logada. As notas no aparelho não se perdem. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold text-foreground">Algo deu errado</h1>
      <p className="text-sm text-muted-foreground">
        Não conseguimos carregar esta tela. O que você escreveu continua salvo neste aparelho e
        será sincronizado quando tudo voltar ao normal.
      </p>
      <div className="flex justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          Tentar de novo
        </button>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-md border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          Recarregar a página
        </button>
      </div>
      {error.digest && <p className="text-xs text-muted-foreground/70">Código: {error.digest}</p>}
    </div>
  )
}

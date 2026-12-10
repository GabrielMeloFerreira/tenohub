import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center gap-4 px-4 text-center">
      <h1 className="text-xl font-semibold text-foreground">Página não encontrada</h1>
      <p className="text-sm text-muted-foreground">O endereço não existe ou foi movido.</p>
      <Link
        href="/"
        className="mx-auto rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
      >
        Voltar para as notas
      </Link>
    </div>
  )
}

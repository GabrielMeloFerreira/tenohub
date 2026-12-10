import { Skeleton } from '@/components/ui/skeleton'

/** Esqueleto enquanto o servidor busca as notas (primeira visita, sem cache). */
export default function Loading() {
  return (
    <div className="flex h-svh w-full" aria-busy="true" aria-label="Carregando">
      <div className="hidden w-64 shrink-0 flex-col gap-3 border-r border-border bg-sidebar p-3 md:flex">
        <div className="flex items-center gap-2">
          <Skeleton className="size-10 rounded-md" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
        <Skeleton className="h-8 w-full" />
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-7 w-full" />
        ))}
      </div>
      <div className="flex w-full flex-col gap-2 border-r border-border p-4 md:w-80">
        <Skeleton className="mb-2 h-6 w-40" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full rounded-[10px]" />
        ))}
      </div>
      <div className="hidden flex-1 md:block" />
    </div>
  )
}

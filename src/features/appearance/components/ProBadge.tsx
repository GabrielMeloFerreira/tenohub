import { cn } from '@/lib/utils'

export default function ProBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-px text-[10px] font-semibold tracking-wide text-white uppercase',
        'bg-[linear-gradient(135deg,var(--primary),#9a3f18)]',
        className
      )}
    >
      Pro
    </span>
  )
}

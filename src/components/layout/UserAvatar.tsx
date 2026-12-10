import { cn } from '@/lib/utils'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2)
  return letters.toUpperCase()
}

/** Foto do provedor de login (Google) ou as iniciais do nome. */
export default function UserAvatar({
  name,
  avatarUrl,
  className,
}: {
  name: string
  avatarUrl: string | null
  className?: string
}) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- URL externa do provedor de login
      <img
        src={avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={cn('size-10 shrink-0 rounded-md object-cover', className)}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/15 text-sm font-semibold text-primary',
        className
      )}
    >
      {initials(name)}
    </span>
  )
}

import { SidebarProvider } from '@/components/ui/sidebar'
import { requireUser } from '@/server/auth'
import Providers from './providers'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()

  return (
    <Providers userId={user.id}>
      <SidebarProvider className="h-svh min-h-0 overflow-hidden">{children}</SidebarProvider>
    </Providers>
  )
}

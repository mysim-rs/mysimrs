import { useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'

import { AiChatScreen } from '#/components/screens/ai-chat/ai-chat-screen'
import { AdministrasiScreen } from '#/components/screens/administratsi/administrasi-screen'
import { ByokScreen } from '#/components/screens/byok/byok-screen'
import { FarmasiScreen } from '#/components/screens/farmasi/farmasi-screen'
import { ItScreen } from '#/components/screens/admin-it/it-screen'
import { LoginScreen } from '#/components/screens/login-screen'
import { PerawatScreen } from '#/components/screens/perawat/perawat-screen'
import { authClient } from '#/lib/auth-client'
import { isStaffSubdomain } from '#/lib/portal'

function HomeScreen() {
  const { data: session, isPending } = authClient.useSession()
  const [hasInitialized, setHasInitialized] = useState(false)
  const isStaff = isStaffSubdomain()

  useEffect(() => {
    if (!isPending) {
      setHasInitialized(true)
    }
  }, [isPending])

  if (isPending && !hasInitialized) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-2">
          <div className="size-8 rounded-full animate-spin border-2 border-primary border-t-transparent" />
          <p className="text-xs text-muted-foreground font-medium">Memuat SIM RS...</p>
        </div>
      </main>
    )
  }

  // 1. Jika belum login
  if (!session) {
    if (isStaff) {
      return <LoginScreen />
    }
    return <AiChatScreen />
  }

  // 2. Jika sudah login, langsung tampilkan workspace sesuai role
  const role = (session.user as { role?: string }).role

  switch (role) {
    case 'dokter':
      return <ByokScreen />
    case 'perawat':
      return <PerawatScreen />
    case 'it':
      return <ItScreen />
    case 'farmasi':
      return <FarmasiScreen />
    case 'administrasi':
      return <AdministrasiScreen />
    default:
      return <LoginScreen />
  }
}

export const Route = createFileRoute('/')({ component: HomeScreen })

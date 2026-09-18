import { createFileRoute } from '@tanstack/react-router'

import { AdministrasiScreen } from '#/components/screens/administratsi/administrasi-screen'
import { DokterScreen } from '#/components/screens/doctor/dokter-screen'
import { FarmasiScreen } from '#/components/screens/farmasi/farmasi-screen'
import { ItScreen } from '#/components/screens/admin-it/it-screen'
import { LoginScreen } from '#/components/screens/login-screen'
import { PerawatScreen } from '#/components/screens/perawat/perawat-screen'
import { authClient } from '#/lib/auth-client'

function HomeScreen() {
  const { data: session, isPending } = authClient.useSession()

  if (isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p>Memuat sesi...</p>
      </main>
    )
  }

  if (!session) {
    return <LoginScreen />
  }

  const role = (session.user as { role?: string }).role

  switch (role) {
    case 'dokter':
      return <DokterScreen />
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

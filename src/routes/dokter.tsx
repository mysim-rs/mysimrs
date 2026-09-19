import { Outlet, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'

import { ByokScreen } from '#/components/screens/byok/byok-screen'
import { authClient } from '#/lib/auth-client'

function DokterRouteComponent() {
  const { data: session, isPending } = authClient.useSession()
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    if (!isPending && !session) {
      navigate({ to: '/login' })
    }
  }, [session, isPending, navigate])

  if (pathname !== '/dokter') {
    return <Outlet />
  }

  if (isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background">
        <div className="size-8 rounded-full animate-spin border-2 border-primary border-t-transparent" />
      </main>
    )
  }

  if (!session) {
    return null
  }

  return <ByokScreen />
}

export const Route = createFileRoute('/dokter')({
  component: DokterRouteComponent,
})

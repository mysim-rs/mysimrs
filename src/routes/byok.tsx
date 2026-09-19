import { Outlet, createFileRoute, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'

import { ByokScreen } from '#/components/screens/byok/byok-screen'
import { authClient } from '#/lib/auth-client'

export const Route = createFileRoute('/byok')({
  validateSearch: (search: Record<string, unknown>) => {
    return {
      poli: typeof search.poli === 'string' ? search.poli : undefined,
    }
  },
  component: ByokRouteComponent,
})

function ByokRouteComponent() {
  const { data: session, isPending } = authClient.useSession()
  const navigate = useNavigate()
  const { poli } = Route.useSearch()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    if (!isPending && !session) {
      navigate({ to: '/login' })
    }
  }, [session, isPending, navigate])

  // If a child route like /byok/$poliId is active, render Outlet
  if (pathname !== '/byok') {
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

  return <ByokScreen poliId={poli} />
}

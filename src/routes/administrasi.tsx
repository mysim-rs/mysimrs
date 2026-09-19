import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { AdministrasiScreen } from '#/components/screens/administratsi/administrasi-screen'
import { authClient } from '#/lib/auth-client'

function AdministrasiRouteComponent() {
  const { data: session, isPending } = authClient.useSession()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isPending && !session) {
      navigate({ to: '/login' })
    }
  }, [session, isPending, navigate])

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

  return <AdministrasiScreen />
}

export const Route = createFileRoute('/administrasi')({
  component: AdministrasiRouteComponent,
})

import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { ItScreen } from '#/components/screens/admin-it/it-screen'
import { authClient } from '#/lib/auth-client'

function ItRouteComponent() {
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

  return <ItScreen />
}

export const Route = createFileRoute('/it')({
  component: ItRouteComponent,
})

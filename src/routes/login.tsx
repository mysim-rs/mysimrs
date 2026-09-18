import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { LoginScreen } from '#/components/screens/login-screen'
import { authClient } from '#/lib/auth-client'

function LoginRouteComponent() {
  const { data: session, isPending } = authClient.useSession()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isPending && session) {
      navigate({ to: '/' })
    }
  }, [session, isPending, navigate])

  return <LoginScreen />
}

export const Route = createFileRoute('/login')({
  component: LoginRouteComponent,
})

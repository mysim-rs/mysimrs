import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { LoginScreen } from '#/components/screens/login-screen'
import { authClient } from '#/lib/auth-client'
import { isStaffSubdomain } from '#/lib/portal'

function LoginRouteComponent() {
  const { data: session, isPending } = authClient.useSession()
  const navigate = useNavigate()

  useEffect(() => {
    if (!isPending && session) {
      const isStaff = isStaffSubdomain()
      if (isStaff) {
        navigate({ to: '/' })
      } else {
        const role = (session.user as { role?: string }).role
        switch (role) {
          case 'dokter':
            navigate({ to: '/byok' })
            break
          case 'perawat':
            navigate({ to: '/perawat' })
            break
          case 'it':
            navigate({ to: '/it' })
            break
          case 'farmasi':
            navigate({ to: '/farmasi' })
            break
          case 'administrasi':
            navigate({ to: '/administrasi' })
            break
          default:
            navigate({ to: '/' })
        }
      }
    }
  }, [session, isPending, navigate])

  return <LoginScreen />
}

export const Route = createFileRoute('/login')({
  component: LoginRouteComponent,
})

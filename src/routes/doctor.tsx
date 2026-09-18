import { Navigate, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'

export const Route = createFileRoute('/doctor')({
  component: DoctorRouteComponent,
})

function DoctorRouteComponent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  if (pathname !== '/doctor') {
    return <Outlet />
  }
  return <Navigate to="/" replace />
}

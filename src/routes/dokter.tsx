import { Navigate, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'

export const Route = createFileRoute('/dokter')({
  component: DokterRouteComponent,
})

function DokterRouteComponent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  if (pathname !== '/dokter') {
    return <Outlet />
  }
  return <Navigate to="/" replace />
}

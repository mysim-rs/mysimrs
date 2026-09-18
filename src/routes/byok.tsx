import { Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { ByokScreen } from '#/components/screens/byok/byok-screen'

export const Route = createFileRoute('/byok')({
  validateSearch: (search: Record<string, unknown>) => {
    return {
      poli: typeof search.poli === 'string' ? search.poli : undefined,
    }
  },
  component: ByokRouteComponent,
})

function ByokRouteComponent() {
  const { poli } = Route.useSearch()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  // If a child route like /byok/$poliId is active, render Outlet
  if (pathname !== '/byok') {
    return <Outlet />
  }

  return <ByokScreen poliId={poli} />
}

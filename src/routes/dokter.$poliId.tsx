import { createFileRoute } from '@tanstack/react-router'
import { ByokScreen } from '#/components/screens/byok/byok-screen'

export const Route = createFileRoute('/dokter/$poliId')({
  component: DokterDynamicRoute,
})

function DokterDynamicRoute() {
  const { poliId } = Route.useParams()
  return <ByokScreen poliId={poliId} />
}

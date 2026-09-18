import { createFileRoute } from '@tanstack/react-router'
import { ByokScreen } from '#/components/screens/byok/byok-screen'

export const Route = createFileRoute('/byok/$poliId')({
  component: ByokDynamicPoliRoute,
})

function ByokDynamicPoliRoute() {
  const { poliId } = Route.useParams()
  return <ByokScreen poliId={poliId} />
}

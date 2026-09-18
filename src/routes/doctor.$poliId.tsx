import { createFileRoute } from '@tanstack/react-router'
import { ByokScreen } from '#/components/screens/byok/byok-screen'

export const Route = createFileRoute('/doctor/$poliId')({
  component: DoctorDynamicRoute,
})

function DoctorDynamicRoute() {
  const { poliId } = Route.useParams()
  return <ByokScreen poliId={poliId} />
}

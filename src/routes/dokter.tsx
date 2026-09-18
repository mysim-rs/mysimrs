import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/dokter')({
  component: () => <Navigate to="/" replace />,
})

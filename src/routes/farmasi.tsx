import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/farmasi')({
  component: () => <Navigate to="/" replace />,
})

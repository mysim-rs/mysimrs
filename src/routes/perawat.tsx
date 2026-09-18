import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/perawat')({
  component: () => <Navigate to="/" replace />,
})

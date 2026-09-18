import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/it')({
  component: () => <Navigate to="/" replace />,
})

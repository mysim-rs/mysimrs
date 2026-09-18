import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/patient')({
  component: () => <Navigate to="/" replace />,
})

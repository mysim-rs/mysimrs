import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/rujukan')({
  component: () => <Navigate to="/" replace />,
})

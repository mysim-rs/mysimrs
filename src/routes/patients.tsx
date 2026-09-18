import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/patients')({
  component: () => <Navigate to="/" replace />,
})

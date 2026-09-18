import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient()

export async function signOut(redirectTo = '/login') {
  const { error } = await authClient.signOut()

  if (error) {
    throw error
  }

  if (typeof window !== 'undefined') {
    window.location.href = redirectTo
  }
}

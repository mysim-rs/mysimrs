import { Header } from '#/components/header'
import { signOut } from '#/lib/auth-client'

export function ItScreen() {
  return (
    <div className="min-h-screen">
      <Header title="Tim IT" onLogout={signOut} />
      <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4">
        <p>Login berhasil sebagai Tim IT</p>
      </main>
    </div>
  )
}

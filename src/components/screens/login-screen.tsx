import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { CircleAlert, Eye, EyeOff, LockKeyhole, UserRound } from 'lucide-react'

import authBackground from '../../../assets/bg-image-authscreen.png'

import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import { authClient } from '#/lib/auth-client'
import { logger } from '#/lib/logger'

type LoginForm = {
  email: string
  password: string
}

const loginError = 'Kata sandi tidak sesuai. Sisa 2 kesempatan mencoba.'
export function LoginScreen() {
  const [showPassword, setShowPassword] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>()

  const onSubmit = async ({ email, password }: LoginForm) => {
    logger.info('login.started', { email })
    clearErrors('root')

    const { error } = await authClient.signIn.email({ email, password })

    if (error) {
      logger.error('login.failed', { email, error: error.message })
      setError('root', { type: 'server', message: loginError })
      return
    }

    logger.success('login.succeeded', { email })
    
    // Check session to route properly on public vs staff domain
    const { data: sessionData } = await authClient.getSession()
    const role = (sessionData?.user as { role?: string })?.role

    if (window.location.search.includes('portal=staff') || window.location.hostname.startsWith('petugas') || window.location.hostname.startsWith('staf') || window.location.hostname.startsWith('admin')) {
      window.location.href = '/'
    } else {
      switch (role) {
        case 'dokter':
          window.location.href = '/byok'
          break
        case 'perawat':
          window.location.href = '/perawat'
          break
        case 'it':
          window.location.href = '/it'
          break
        case 'farmasi':
          window.location.href = '/farmasi'
          break
        case 'administrasi':
          window.location.href = '/administrasi'
          break
        default:
          window.location.href = '/'
      }
    }
  }

  return (
    <main className="flex min-h-screen w-full bg-white">
      <section className="relative hidden min-h-screen flex-1 overflow-hidden md:block">
        <img
          src={authBackground}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-b from-black/50 to-black/25" />
      </section>

      <section className="flex min-h-screen w-full flex-1 flex-col items-center justify-center gap-7 overflow-hidden p-6 md:w-1/2">
        <div className="w-full max-w-[400px] space-y-2">
          <h1 className="text-[28px] font-bold leading-tight text-slate-900">
            Selamat Datang
          </h1>
          <p className="text-[15px] leading-[22.5px] text-slate-500">
            Masuk ke SIM RS JUNARABA
          </p>
        </div>

        <form
          className="flex w-full max-w-[400px] flex-col items-center gap-10"
          onSubmit={handleSubmit(onSubmit)}
        >
          <div className="flex w-full flex-col gap-4">
            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="text-sm font-semibold text-slate-900"
              >
                Nama Pengguna atau Email
              </Label>
              <div className="relative">
                <UserRound className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-500" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="contoh@sanajaya.com"
                  className="h-12 rounded-xl border-slate-200 bg-transparent pl-12 text-[15px] text-slate-900 placeholder:text-slate-500"
                  {...register('email', { required: 'Email wajib diisi.' })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="password"
                className="text-sm font-semibold text-slate-900"
              >
                Password
              </Label>
              <div className="relative">
                <LockKeyhole
                  className={`absolute left-4 top-1/2 size-5 -translate-y-1/2 ${errors.root ? 'text-red-600' : 'text-slate-500'}`}
                />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className={`h-12 rounded-xl bg-transparent pl-12 pr-12 text-[15px] text-slate-900 placeholder:text-slate-500 ${errors.root ? 'border-red-600 focus-visible:ring-red-600' : 'border-slate-200'}`}
                  {...register('password', {
                    required: 'Kata sandi wajib diisi.',
                  })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  className="absolute right-3 top-1/2 size-8 -translate-y-1/2 text-slate-500 hover:bg-transparent"
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </Button>
              </div>
              {errors.root ? (
                <div className="flex items-start gap-1.5 text-xs font-medium text-red-600">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
                  <p>{errors.root.message}</p>
                </div>
              ) : null}
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-[50px] w-full rounded-xl bg-teal-600 text-base font-bold text-white hover:bg-teal-700"
          >
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </Button>
        </form>
      </section>
    </main>
  )
}

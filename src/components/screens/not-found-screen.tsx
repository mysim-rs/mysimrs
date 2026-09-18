import { ArrowLeft, FileQuestion, Home, LogOut, SearchX, ShieldAlert } from 'lucide-react'

import { Button } from '#/components/ui/button'
import { signOut } from '#/lib/auth-client'

export function NotFoundScreen() {
  const handleGoHome = () => {
    if (typeof window !== 'undefined') {
      window.location.href = '/'
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50/80 px-4 py-12 text-slate-900">
      <div className="w-full max-w-lg rounded-3xl border-2 border-slate-200 bg-white p-8 shadow-xl text-center space-y-6">
        {/* Animated Badge & Icon */}
        <div className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-teal-50 text-teal-700 ring-8 ring-teal-50/60">
          <SearchX className="size-10 text-teal-700" />
        </div>

        <div className="space-y-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-slate-600 border border-slate-200">
            ERROR 404
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            Halaman atau tautan layanan medis yang Anda tuju tidak ditemukan, telah dipindahkan, atau sesi Anda telah berakhir.
          </p>
        </div>

        {/* Info Box */}
        <div className="rounded-2xl border border-teal-100 bg-teal-50/40 p-4 text-xs text-slate-600 space-y-1">
          <div className="font-bold text-teal-900 flex items-center justify-center gap-1.5">
            <ShieldAlert className="size-4 text-teal-700" />
            Sistem Informasi Manajemen Rumah Sakit (SIMRS)
          </div>
          <p>
            Pastikan URL sudah sesuai atau silakan kembali ke dashboard utama untuk melanjutkan pelayanan pasien.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button
            onClick={handleGoHome}
            className="w-full sm:w-auto rounded-2xl bg-teal-700 px-6 py-2.5 font-bold text-white shadow-sm hover:bg-teal-800 gap-2"
          >
            <Home className="size-4" />
            Kembali ke Dashboard
          </Button>

          <Button
            variant="outline"
            onClick={() => signOut()}
            className="w-full sm:w-auto rounded-2xl border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 gap-2"
          >
            <LogOut className="size-4 text-slate-500" />
            Login Ulang
          </Button>
        </div>
      </div>

      <div className="mt-8 text-xs text-slate-400">
        SIMRS SATUSEHAT • Terintegrasi Kementerian Kesehatan RI
      </div>
    </div>
  )
}

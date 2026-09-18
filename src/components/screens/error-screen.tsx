import { AlertOctagon, Home, RefreshCw, RotateCcw } from 'lucide-react'

import { Button } from '#/components/ui/button'

interface ErrorScreenProps {
  error?: Error | unknown
  reset?: () => void
}

export function ErrorScreen({ error, reset }: ErrorScreenProps) {
  const errorMessage =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Terjadi kesalahan internal pada sistem.'

  const handleReload = () => {
    if (reset) {
      reset()
    } else if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  const handleGoHome = () => {
    if (typeof window !== 'undefined') {
      window.location.href = '/'
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50/80 px-4 py-12 text-slate-900">
      <div className="w-full max-w-lg rounded-3xl border-2 border-rose-200 bg-white p-8 shadow-xl text-center space-y-6">
        {/* Error Icon */}
        <div className="mx-auto flex size-20 items-center justify-center rounded-3xl bg-rose-50 text-rose-700 ring-8 ring-rose-50/60">
          <AlertOctagon className="size-10 text-rose-600" />
        </div>

        <div className="space-y-2">
          <span className="rounded-full bg-rose-100 px-3 py-1 font-mono text-xs font-bold text-rose-800 border border-rose-200">
            SYSTEM ERROR
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Terjadi Kendala Sistem
          </h1>
          <p className="text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            Sistem mengalami kendala saat memproses permintaan Anda. Data rekam medis tetap aman tersimpan.
          </p>
        </div>

        {/* Error Details Box */}
        <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-left space-y-1">
          <div className="text-xs font-bold text-rose-900">
            Pesan Kesalahan:
          </div>
          <div className="font-mono text-xs text-rose-800 bg-white/80 p-2.5 rounded-xl border border-rose-200 break-words max-h-28 overflow-y-auto">
            {errorMessage}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Button
            onClick={handleReload}
            className="w-full sm:w-auto rounded-2xl bg-teal-700 px-6 py-2.5 font-bold text-white shadow-sm hover:bg-teal-800 gap-2"
          >
            <RefreshCw className="size-4" />
            Coba Lagi
          </Button>

          <Button
            variant="outline"
            onClick={handleGoHome}
            className="w-full sm:w-auto rounded-2xl border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 gap-2"
          >
            <Home className="size-4 text-slate-500" />
            Kembali ke Beranda
          </Button>
        </div>
      </div>

      <div className="mt-8 text-xs text-slate-400">
        SIMRS SATUSEHAT • Hubungi Tim IT jika kendala berlanjut
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  Pill,
  RefreshCw,
  Sparkles,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Header } from '#/components/header'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { FarmasiDialog } from './farmasi-dialog'
import { authClient, signOut } from '#/lib/auth-client'
import {
  broadcastQueueUpdate,
  subscribeToQueueUpdates,
} from '#/lib/realtime-events'
import { calculateAge } from '#/lib/utils'
import { fetchEncounters } from '#/services/encounter-api.service'

import type { EncounterItem } from '#/services/encounter-api.service'

export function FarmasiScreen() {
  const { data: session } = authClient.useSession()
  const userName = session?.user?.name

  const [pharmacyList, setPharmacyList] = useState<EncounterItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedEncounter, setSelectedEncounter] =
    useState<EncounterItem | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      // Fetch encounters that have prescription or actionType = 'resep_obat'
      const data = await fetchEncounters({
        pharmacyQueue: true,
      })
      setPharmacyList(data)
    } catch {
      if (!silent) toast.error('Gagal memuat antrian obat farmasi')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    loadData()

    // Real-time synchronization via BroadcastChannel, storage events, and active polling
    const unsubscribe = subscribeToQueueUpdates((event) => {
      loadData(true)
      if (event?.type === 'PRESCRIPTION_REVISED') {
        toast.info(
          `Dokter telah merevisi resep untuk pasien ${event.patientName || ''}`,
        )
      } else if (event?.type === 'QUEUE_UPDATED' && event.patientName) {
        toast.info(`Resep obat baru masuk untuk pasien ${event.patientName}`)
      }
    })

    // Active auto-sync interval every 2 seconds without requiring manual refresh
    const interval = setInterval(() => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        loadData(true)
      }
    }, 2000)

    const handleFocus = () => loadData(true)
    window.addEventListener('focus', handleFocus)

    return () => {
      unsubscribe()
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [])

  const handleOpenPrescription = (encounter: EncounterItem) => {
    setSelectedEncounter(encounter)
    setDialogOpen(true)
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Header title="Home" onLogout={signOut} />

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Header Card */}
        <section className="mb-6 flex flex-col gap-4 rounded-2xl border border-indigo-100 bg-white/90 p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 ring-8 ring-indigo-50/50">
              <Pill className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                Pelayanan Farmasi & Resep Obat
              </h1>
              <p className="text-sm text-slate-600">
                Antrian penyiapan dan penyerahan obat pasien rawat jalan {userName ? `• ${userName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadData()}
              disabled={loading}
              className="gap-2 border-slate-200 bg-white hover:bg-slate-50"
            >
              <RefreshCw
                className={`size-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </div>
        </section>

        {/* Main Card: List Antrian Obat - Matching Sketch home.png */}
        <Card className="border-2 border-slate-300 rounded-3xl bg-white shadow-sm overflow-hidden">
          <CardHeader className="border-b border-slate-100 py-5 px-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900">
                  List Antrian Obat
                </CardTitle>
                <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
                  </span>
                  Realtime
                </div>
              </div>
              <Badge variant="outline" className="text-slate-600 font-bold">
                {pharmacyList.length} Antrian
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading && pharmacyList.length === 0 ? (
              <div className="flex min-h-64 items-center justify-center p-8">
                <p className="text-sm text-slate-500">Memuat antrian obat...</p>
              </div>
            ) : pharmacyList.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-2 p-8 text-center">
                <Pill className="size-12 text-slate-300" />
                <p className="font-bold text-slate-700 text-lg">
                  Belum ada resep obat yang masuk
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Resep obat yang diberikan dokter saat pemeriksaan rawat jalan akan muncul di sini secara otomatis.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th scope="col" className="px-6 py-4">
                        Antrian
                      </th>
                      <th scope="col" className="px-6 py-4">
                        Nama
                      </th>
                      <th scope="col" className="px-6 py-4">
                        Poliklinik
                      </th>
                      <th scope="col" className="px-6 py-4">
                        Status Obat
                      </th>
                      <th scope="col" className="px-6 py-4 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pharmacyList.map((encounter) => {
                      const isIssue = encounter.pharmacyStatus === 'issue'
                      const isPrepared = encounter.pharmacyStatus === 'prepared'
                      const isCompleted = encounter.pharmacyStatus === 'completed'
                      const isRevised = encounter.pharmacyStatus === 'revised'

                      return (
                        <tr
                          key={encounter.id}
                          className={`transition-colors hover:bg-slate-50/80 ${
                            isIssue
                              ? 'bg-amber-50/60'
                              : isRevised
                                ? 'bg-indigo-50/40'
                                : isPrepared
                                  ? 'bg-teal-50/40'
                                  : isCompleted
                                    ? 'bg-emerald-50/30'
                                    : ''
                          }`}
                        >
                          {/* Column: Antrian */}
                          <td className="px-6 py-4 font-mono font-extrabold text-slate-900 text-lg">
                            <span className="tracking-tight">
                              {encounter.pharmacyQueueNumber ||
                                (encounter.encounterType === 'inpatient'
                                  ? `${encounter.queueNumber}-R`
                                  : encounter.queueNumber)}
                            </span>
                          </td>

                          {/* Column: Nama (Matching Sketch 'Nopal') */}
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900 text-base">
                              {encounter.patientName}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                              {encounter.patientBirthDate && (
                                <span className="font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 text-[11px]">
                                  {calculateAge(encounter.patientBirthDate)}
                                </span>
                              )}
                              {encounter.patientNik && (
                                <span>NIK: {encounter.patientNik}</span>
                              )}
                            </div>
                          </td>

                          {/* Column: Poliklinik */}
                          <td className="px-6 py-4 text-slate-700 font-medium">
                            {encounter.locationName}
                          </td>

                          {/* Column: Status Obat */}
                          <td className="px-6 py-4">
                            {isIssue ? (
                              <Badge className="bg-amber-100 text-amber-900 border-amber-300 font-bold gap-1">
                                <AlertTriangle className="size-3" />
                                Obat Bermasalah
                              </Badge>
                            ) : isRevised ? (
                              <Badge className="bg-indigo-100 text-indigo-900 border-indigo-300 font-bold gap-1">
                                <Sparkles className="size-3" />
                                Resep Direvisi
                              </Badge>
                            ) : isPrepared ? (
                              <Badge className="bg-teal-100 text-teal-900 border-teal-300 font-bold gap-1">
                                <CheckCircle2 className="size-3" />
                                1. Siap Diambil
                              </Badge>
                            ) : isCompleted ? (
                              <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-bold gap-1">
                                <CheckCircle2 className="size-3" />
                                2. Selesai Diserahkan
                              </Badge>
                            ) : (
                              <Badge className="bg-sky-100 text-sky-900 border-sky-300 font-bold">
                                Menunggu Penyiapan
                              </Badge>
                            )}
                          </td>

                          {/* Column: Actions - Matching Sketch ["Lihat Obat"] */}
                          <td className="px-6 py-4 text-right">
                            <Button
                              size="sm"
                              variant={isIssue ? 'outline' : 'default'}
                              onClick={() => handleOpenPrescription(encounter)}
                              className={`rounded-xl font-bold px-4 py-2 ${
                                isIssue
                                  ? 'border-2 border-amber-400 text-amber-950 bg-amber-50 hover:bg-amber-100'
                                  : isPrepared
                                    ? 'bg-teal-700 text-white hover:bg-teal-800 shadow-xs'
                                    : isCompleted
                                      ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                      : 'bg-slate-900 text-white hover:bg-slate-950 shadow-xs'
                              }`}
                            >
                              &quot;Lihat Obat&quot;
                            </Button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Farmasi Dialog */}
      <FarmasiDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        encounter={selectedEncounter}
        onSuccess={() => loadData(true)}
      />
    </div>
  )
}

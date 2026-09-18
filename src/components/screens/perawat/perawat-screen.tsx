import { useEffect, useState } from 'react'
import {
  BedDouble,
  CheckCircle2,
  Clock,
  HeartPulse,
  LogOut,
  RefreshCw,
  UserCheck,
} from 'lucide-react'
import { toast } from 'sonner'

import { Header } from '#/components/header'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { WARDS_LIST, getNurseWard } from '#/config/ward'
import { authClient, signOut } from '#/lib/auth-client'
import {
  broadcastQueueUpdate,
  subscribeToQueueUpdates,
} from '#/lib/realtime-events'
import {
  dischargeInpatient,
  fetchEncounters,
} from '#/services/encounter-api.service'
import { calculateAge } from '#/lib/utils'

import type { EncounterItem } from '#/services/encounter-api.service'

export function PerawatScreen() {
  const { data: session } = authClient.useSession()
  const userEmail = session?.user?.email
  const userName = session?.user?.name
  const assignedWard = getNurseWard(userEmail)

  const [inpatientList, setInpatientList] = useState<EncounterItem[]>([])
  const [selectedWard, setSelectedWard] = useState<string>(
    assignedWard || 'ALL',
  )
  const [loading, setLoading] = useState(false)
  const [selectedDischarge, setSelectedDischarge] =
    useState<EncounterItem | null>(null)
  const [discharging, setDischarging] = useState(false)

  // Sync assigned ward from session
  useEffect(() => {
    if (assignedWard) {
      setSelectedWard(assignedWard)
    }
  }, [assignedWard])

  const currentWardFilter = assignedWard || selectedWard

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await fetchEncounters({
        encounterType: 'inpatient',
        ward: currentWardFilter !== 'ALL' ? currentWardFilter : undefined,
        status: 'in-progress',
      })
      setInpatientList(data)
    } catch {
      if (!silent) {
        toast.error('Gagal memuat daftar pasien rawat inap')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }

  // 1. Load data on filter change
  useEffect(() => {
    loadData()
  }, [currentWardFilter])

  // 2. Real-time updates via BroadcastChannel and polling
  useEffect(() => {
    const unsubscribe = subscribeToQueueUpdates(() => {
      loadData(true)
    })

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadData(true)
      }
    }, 3000)

    const handleFocus = () => loadData(true)
    window.addEventListener('focus', handleFocus)

    return () => {
      unsubscribe()
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [currentWardFilter])

  const handleConfirmDischarge = async () => {
    if (!selectedDischarge) return
    setDischarging(true)
    try {
      await dischargeInpatient(selectedDischarge.id)
      broadcastQueueUpdate()
      toast.success(
        `Pasien ${selectedDischarge.patientName} telah selesai rawat inap & disinkronkan ke SATUSEHAT!`,
      )
      setSelectedDischarge(null)
      loadData(true)
    } catch {
      toast.error('Gagal menyelesaikan rawat inap')
    } finally {
      setDischarging(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Header title="Home" onLogout={signOut} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Header Card */}
        <section className="mb-6 flex flex-col gap-4 rounded-2xl border border-amber-100 bg-white/90 p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-12 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-8 ring-amber-50/50">
              <BedDouble className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                Pelayanan Rawat Inap (Ranap)
              </h1>
              <p className="text-sm text-slate-600">
                Manajemen asuhan keperawatan & kepulangan pasien{' '}
                {userName ? `• ${userName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {assignedWard ? (
              <Badge className="bg-amber-50 text-amber-800 border-amber-200 px-3 py-1.5 text-sm font-medium">
                {assignedWard}
              </Badge>
            ) : (
              <Select value={selectedWard} onValueChange={setSelectedWard}>
                <SelectTrigger className="w-[220px] border-slate-200 bg-white">
                  <SelectValue placeholder="Pilih Bangsal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Bangsal</SelectItem>
                  {WARDS_LIST.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Button
              variant="outline"
              size="icon"
              onClick={() => loadData()}
              disabled={loading}
              title="Segarkan data"
            >
              <RefreshCw
                className={`size-4 ${loading ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        </section>

        {/* List Pasien Rawat Inap - Matching Sketch: home.png */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-xl font-bold tracking-tight text-slate-950">
                  List Pasien Rawat Inap
                </CardTitle>
                <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
                  </span>
                  Realtime
                </div>
              </div>
              <Badge variant="outline" className="text-slate-600">
                Total: {inpatientList.length} Pasien
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading && inpatientList.length === 0 ? (
              <div className="flex min-h-64 items-center justify-center p-8">
                <p className="text-sm text-slate-500">
                  Memuat daftar pasien rawat inap...
                </p>
              </div>
            ) : inpatientList.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-2 p-8 text-center">
                <BedDouble className="size-10 text-slate-300" />
                <p className="font-medium text-slate-700">
                  Tidak ada pasien rawat inap aktif
                </p>
                <p className="text-xs text-slate-500">
                  Pasien yang didaftarkan ke rawat inap oleh dokter akan muncul di sini secara realtime.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th scope="col" className="px-6 py-4">
                        Nama
                      </th>
                      <th scope="col" className="px-6 py-4">
                        Kamar / Bangsal
                      </th>
                      <th scope="col" className="px-6 py-4">
                        Diagnosis / Catatan
                      </th>
                      <th scope="col" className="px-6 py-4">
                        Waktu Masuk
                      </th>
                      <th scope="col" className="px-6 py-4 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inpatientList.map((item) => (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-slate-50/60"
                      >
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900 text-base">
                            {item.patientName}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            {item.patientBirthDate && (
                              <span className="font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 text-[11px]">
                                {calculateAge(item.patientBirthDate)}
                              </span>
                            )}
                            {item.patientNik && (
                              <span>NIK: {item.patientNik}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-800">
                          <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-900 border border-amber-200">
                            {item.ward || 'VIP 1'}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-700 max-w-xs">
                          <p className="truncate">
                            {item.complaint ||
                              item.assessment?.diagnosis ||
                              'Perawatan Inap'}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-xs text-slate-500">
                          <div className="flex items-center gap-1">
                            <Clock className="size-3.5" />
                            {new Date(item.periodStart).toLocaleDateString(
                              'id-ID',
                              {
                                dateStyle: 'medium',
                              },
                            )}
                          </div>
                          <span className="text-slate-400">
                            {new Date(item.periodStart).toLocaleTimeString(
                              'id-ID',
                              {
                                hour: '2-digit',
                                minute: '2-digit',
                              },
                            )}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <Button
                            size="sm"
                            className="bg-emerald-700 text-white hover:bg-emerald-800"
                            onClick={() => setSelectedDischarge(item)}
                          >
                            [Selesai Ranap]
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Discharge Confirmation Dialog */}
        <Dialog
          open={Boolean(selectedDischarge)}
          onOpenChange={(open) => {
            if (!open) setSelectedDischarge(null)
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <CheckCircle2 className="size-5 text-emerald-600" />
                Konfirmasi Selesai Rawat Inap
              </DialogTitle>
              <DialogDescription>
                Pasien <strong className="text-slate-900">{selectedDischarge?.patientName}</strong> di ruang{' '}
                <strong className="text-slate-900">{selectedDischarge?.ward}</strong> akan dipulangkan dan status kunjungan rawat inap diselesaikan di SATUSEHAT.
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 text-xs text-emerald-800">
              <p className="font-semibold mb-1">Status Kepulangan (Discharge):</p>
              <p>
                Status Encounter di SATUSEHAT akan diperbarui menjadi <strong>finished</strong> dengan disposisi pulang ke rumah.
              </p>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => setSelectedDischarge(null)}
                disabled={discharging}
              >
                Batal
              </Button>
              <Button
                className="bg-emerald-700 text-white hover:bg-emerald-800"
                onClick={handleConfirmDischarge}
                disabled={discharging}
              >
                {discharging ? 'Memproses...' : 'Ya, Selesai Ranap'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  )
}

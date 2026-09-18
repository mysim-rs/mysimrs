import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  RefreshCw,
  Stethoscope,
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
import { PatientDetailScreen } from '#/components/doctor/patient-detail-screen'
import { DoctorPrescriptionIssueDialog } from '#/components/doctor/doctor-prescription-issue-dialog'
import { broadcastQueueUpdate, subscribeToQueueUpdates } from '#/lib/realtime-events'
import { authClient, signOut } from '#/lib/auth-client'
import { calculateAge } from '#/lib/utils'
import { getDoctorPoliIdentifier } from '#/config/poliklinik'
import {
  fetchEncounters,
  updateEncounterStatus,
} from '#/services/encounter-api.service'

import type { EncounterItem } from '#/services/encounter-api.service'

const POLI_OPTIONS = [
  { value: 'POLI-UMUM', label: 'Poliklinik Umum' },
  { value: 'POLI-GIGI', label: 'Poliklinik Gigi' },
  { value: 'POLI-ANAK', label: 'Poliklinik Anak' },
  { value: 'POLI-PENYAKIT-DALAM', label: 'Poliklinik Penyakit Dalam' },
  { value: 'POLI-KEBIDANAN', label: 'Poliklinik Kebidanan' },
]

export function DokterScreen() {
  const { data: session } = authClient.useSession()
  const userEmail = session?.user?.email
  const userName = session?.user?.name
  const assignedPoli = getDoctorPoliIdentifier(userEmail)

  const [encountersList, setEncountersList] = useState<EncounterItem[]>([])
  const [selectedPoli, setSelectedPoli] = useState<string>(
    assignedPoli || 'POLI-UMUM',
  )
  const [loading, setLoading] = useState(false)
  const [examiningPatient, setExaminingPatient] = useState<EncounterItem | null>(
    null,
  )
  const [selectedIssueEncounter, setSelectedIssueEncounter] =
    useState<EncounterItem | null>(null)
  const [issueDialogOpen, setIssueDialogOpen] = useState(false)

  // Sync selectedPoli when user session resolves
  useEffect(() => {
    if (assignedPoli) {
      setSelectedPoli(assignedPoli)
    }
  }, [assignedPoli])

  const currentPoliIdentifier = assignedPoli || selectedPoli
  const currentPoliLabel =
    POLI_OPTIONS.find((p) => p.value === currentPoliIdentifier)?.label ||
    'Poliklinik'

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await fetchEncounters({
        locationIdentifier: currentPoliIdentifier,
      })
      setEncountersList(data)
    } catch {
      if (!silent) {
        toast.error('Gagal memuat daftar antrian pasien')
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }

  // 1. Initial and filter load
  useEffect(() => {
    if (currentPoliIdentifier) {
      loadData()
    }
  }, [currentPoliIdentifier])

  // 2. Real-time updates via BroadcastChannel, window focus, and background polling (every 3s)
  useEffect(() => {
    // Instant cross-tab sync when someone registers, pharmacy reports issue, or updates a queue
    const unsubscribe = subscribeToQueueUpdates((event) => {
      loadData(true)
      if (event?.type === 'PHARMACY_ISSUE') {
        toast.warning(
          `⚠️ Resep obat pasien ${event.patientName || ''} bermasalah: ${event.message || ''}`,
          { duration: 8000 },
        )
      } else if (event?.type === 'PHARMACY_COMPLETED') {
        toast.success(
          `Penyerahan obat untuk pasien ${event.patientName || ''} telah selesai!`,
        )
      }
    })

    // Poll every 3 seconds if tab is visible
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadData(true)
      }
    }, 3000)

    // Revalidate on window focus
    const handleFocus = () => loadData(true)
    window.addEventListener('focus', handleFocus)

    return () => {
      unsubscribe()
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [currentPoliIdentifier])

  const handleStartExamination = async (encounter: EncounterItem) => {
    setExaminingPatient(encounter)
    if (encounter.status === 'arrived') {
      try {
        await updateEncounterStatus(encounter.id, 'in-progress')
        setEncountersList((prev) =>
          prev.map((e) =>
            e.id === encounter.id ? { ...e, status: 'in-progress' } : e,
          ),
        )
        broadcastQueueUpdate()
      } catch {
        // Fallback silently if update fails
      }
    }
  }

  // If doctor is examining a patient, show PatientDetailScreen matching screen periksa.png
  if (examiningPatient) {
    return (
      <PatientDetailScreen
        encounter={examiningPatient}
        onBack={() => {
          setExaminingPatient(null)
          loadData(true)
        }}
      />
    )
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Header title="Home" onLogout={signOut} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Header Card */}
        <section className="mb-6 flex flex-col gap-4 rounded-2xl border border-teal-100 bg-white/90 p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-8 ring-teal-50/50">
              <Stethoscope className="size-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                Pemeriksaan Dokter {assignedPoli ? `- ${currentPoliLabel}` : 'Poli'}
              </h1>
              <p className="text-sm text-slate-600">
                Daftar antrian pasien rawat jalan hari ini {userName ? `• ${userName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {assignedPoli ? (
              <Badge className="bg-teal-50 text-teal-800 border-teal-200 px-3 py-1.5 text-sm font-medium">
                {currentPoliLabel}
              </Badge>
            ) : (
              <Select value={selectedPoli} onValueChange={setSelectedPoli}>
                <SelectTrigger className="w-[200px] border-slate-200 bg-white">
                  <SelectValue placeholder="Pilih Poliklinik" />
                </SelectTrigger>
                <SelectContent>
                  {POLI_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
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

        {/* List Pasien Card - Following Sketch */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CardTitle className="text-xl font-bold tracking-tight text-slate-950">
                  List Pasien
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
                Total: {encountersList.length} Pasien
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            {loading && encountersList.length === 0 ? (
              <div className="flex min-h-64 items-center justify-center p-8">
                <p className="text-sm text-slate-500">Memuat list pasien...</p>
              </div>
            ) : encountersList.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-2 p-8 text-center">
                <Clock className="size-10 text-slate-300" />
                <p className="font-medium text-slate-700">Belum ada antrian pasien</p>
                <p className="text-xs text-slate-500">
                  Pasien yang didaftarkan ke poliklinik akan muncul di sini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-600">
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
                        Status
                      </th>
                      <th scope="col" className="px-6 py-4 text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {encountersList.map((encounter) => {
                      const hasPharmacyIssue = encounter.pharmacyStatus === 'issue'
                      const isFinished =
                        encounter.status === 'finished' && !hasPharmacyIssue

                      return (
                        <tr
                          key={encounter.id}
                          className={`transition-colors ${
                            hasPharmacyIssue
                              ? 'bg-amber-100/80 border-l-4 border-amber-500 font-medium'
                              : isFinished
                                ? 'hover:bg-slate-50/60'
                                : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="px-6 py-4 font-bold text-teal-800 text-base">
                            {encounter.queueNumber}
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-900 flex items-center gap-2">
                              <span>{encounter.patientName}</span>
                              {hasPharmacyIssue && (
                                <Badge className="bg-amber-200 text-amber-900 border-amber-400 font-bold text-[10px] px-1.5 py-0">
                                  Resep Bermasalah
                                </Badge>
                              )}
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
                          <td className="px-6 py-4 text-slate-700">
                            {encounter.locationName}
                          </td>
                          <td className="px-6 py-4">
                            {hasPharmacyIssue ? (
                              <Badge className="bg-amber-200 text-amber-950 border-amber-400 font-bold gap-1">
                                <AlertTriangle className="size-3 text-amber-700" />
                                Resep Bermasalah
                              </Badge>
                            ) : encounter.status === 'arrived' ? (
                              <Badge className="bg-amber-50 text-amber-700 border-amber-200">
                                Menunggu
                              </Badge>
                            ) : encounter.status === 'in-progress' ? (
                              <Badge className="bg-teal-50 text-teal-700 border-teal-200">
                                Sedang Diperiksa
                              </Badge>
                            ) : encounter.status === 'finished' ? (
                              <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200">
                                Selesai
                              </Badge>
                            ) : (
                              <Badge variant="outline">{encounter.status}</Badge>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            {hasPharmacyIssue ? (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setSelectedIssueEncounter(encounter)
                                  setIssueDialogOpen(true)
                                }}
                                className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-xs border border-amber-700"
                              >
                                <AlertTriangle className="mr-1.5 size-4" />
                                Lihat Detail / Edit Resep
                              </Button>
                            ) : isFinished ? (
                              <Button
                                size="sm"
                                disabled
                                variant="outline"
                                className="rounded-lg bg-emerald-50 font-semibold text-emerald-800 border-emerald-300 opacity-90 cursor-not-allowed hover:bg-emerald-50"
                              >
                                <CheckCircle2 className="mr-1.5 size-4 text-emerald-600" />
                                Selesai
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                className="bg-teal-700 text-white hover:bg-teal-800"
                                onClick={() => handleStartExamination(encounter)}
                              >
                                <UserCheck className="mr-1.5 size-4" />
                                Periksa Pasien
                              </Button>
                            )}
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

      {/* Doctor Prescription Issue & Revision Dialog */}
      <DoctorPrescriptionIssueDialog
        open={issueDialogOpen}
        onOpenChange={setIssueDialogOpen}
        encounter={selectedIssueEncounter}
        onSuccess={() => loadData(true)}
      />
    </div>
  )
}


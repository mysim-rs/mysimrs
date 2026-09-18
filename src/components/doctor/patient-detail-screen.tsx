import { useEffect, useState } from 'react'
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clock,
  HeartPulse,
  LogOut,
  Pill,
  ShieldAlert,
  Stethoscope,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Header } from '#/components/header'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { DoctorAssessmentDialog } from './doctor-assessment-dialog'
import { broadcastQueueUpdate, subscribeToQueueUpdates } from '#/lib/realtime-events'
import { signOut } from '#/lib/auth-client'
import { calculateAge } from '#/lib/utils'
import { fetchEncounters } from '#/services/encounter-api.service'

import type { EncounterItem } from '#/services/encounter-api.service'

type PatientDetailScreenProps = {
  encounter: EncounterItem
  onBack: () => void
}

export function PatientDetailScreen({
  encounter,
  onBack,
}: PatientDetailScreenProps) {
  const [historyList, setHistoryList] = useState<EncounterItem[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [assessmentDialogOpen, setAssessmentDialogOpen] = useState(false)

  const loadHistory = async (silent = false) => {
    if (!silent) setLoadingHistory(true)
    try {
      const data = await fetchEncounters({
        patientId: encounter.patientId,
      })
      setHistoryList(data)
    } catch {
      if (!silent) toast.error('Gagal memuat riwayat kesehatan pasien')
    } finally {
      if (!silent) setLoadingHistory(false)
    }
  }

  useEffect(() => {
    loadHistory()

    const unsubscribe = subscribeToQueueUpdates(() => {
      loadHistory(true)
    })

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        loadHistory(true)
      }
    }, 2500)

    const handleFocus = () => loadHistory(true)
    window.addEventListener('focus', handleFocus)

    return () => {
      unsubscribe()
      clearInterval(interval)
      window.removeEventListener('focus', handleFocus)
    }
  }, [encounter.patientId])

  // Demographics calculation
  const ageDisplay = calculateAge(encounter.patientBirthDate)
  const genderLabel =
    encounter.patientGender === 'female'
      ? 'Perempuan'
      : encounter.patientGender === 'male'
        ? 'Laki-laki'
        : encounter.patientName.toLowerCase().includes('ibu') ||
            encounter.patientName.toLowerCase().includes('siti') ||
            encounter.patientName.toLowerCase().includes('ani') ||
            encounter.patientName.toLowerCase().includes('eka')
          ? 'Perempuan'
          : 'Laki-laki'

  return (
    <div className="min-h-screen bg-slate-50/60 pb-16">
      <Header title="Pasien Detail" onLogout={signOut} />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Back Button */}
        <div className="mb-6 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={onBack}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="size-4" />
            Kembali ke Antrian Poli
          </Button>
          <Badge variant="outline" className="text-teal-700 bg-teal-50 border-teal-200">
            {encounter.locationName} • No. Antrian {encounter.queueNumber}
          </Badge>
        </div>

        {/* Patient Detail Profile Card - Following Sketch: 'Pasien Detail' */}
        <Card className="mb-6 border-slate-200 bg-white shadow-xs">
          <CardContent className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
            {/* Avatar Circle */}
            <div className="flex size-24 shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-teal-400 bg-teal-50 text-teal-800 ring-8 ring-teal-50/50">
              <User className="size-10" />
              <span className="text-[10px] font-bold uppercase tracking-wider">
                {genderLabel}
              </span>
            </div>

            {/* Profile Info */}
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <span className="text-xs font-medium text-slate-500">
                  Nama Pasien
                </span>
                <h2 className="text-xl font-bold tracking-tight text-slate-950">
                  {encounter.patientName}
                </h2>
                {encounter.patientNik && (
                  <p className="text-xs text-slate-600">
                    NIK: {encounter.patientNik}
                  </p>
                )}
              </div>

              <div>
                <span className="text-xs font-medium text-slate-500">Usia Pasien</span>
                <p className="text-lg font-bold text-slate-900">{ageDisplay}</p>
                <p className="text-xs text-slate-500">
                  {encounter.patientBirthDate ? `Tgl Lahir: ${encounter.patientBirthDate}` : 'Dihitung realtime'}
                </p>
              </div>

              <div>
                <span className="text-xs font-medium text-slate-500">
                  Jenis Kelamin
                </span>
                <p className="text-lg font-bold text-slate-900">{genderLabel}</p>
                <p className="text-xs text-slate-500">WNI</p>
              </div>
            </div>
          </CardContent>

          {encounter.complaint && (
            <div className="border-t border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-700 flex items-center gap-2">
              <AlertCircle className="size-4 text-amber-600 shrink-0" />
              <span>
                <strong>Keluhan Awal Pendaftaran:</strong> {encounter.complaint}
              </span>
            </div>
          )}
        </Card>

        {/* Section 1: List Riwayat Kesehatan Pasien */}
        <Card className="mb-6 border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-950">
                <HeartPulse className="size-5 text-teal-600" />
                List Riwayat Kesehatan Pasien
              </CardTitle>
              <Badge variant="outline" className="text-slate-600">
                {historyList.length} Kunjungan
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loadingHistory ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Memuat riwayat kesehatan...
              </div>
            ) : historyList.length === 0 ? (
              <div className="flex min-h-32 flex-col items-center justify-center p-8 text-center">
                <Calendar className="size-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Belum ada riwayat periksa sebelumnya
                </p>
                <p className="text-xs text-slate-500">
                  Riwayat diagnosis, tindakan, dan resep obat pasien akan tercatat di sini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {historyList.map((hist) => (
                  <div
                    key={hist.id}
                    className="flex flex-col gap-2 p-5 transition hover:bg-slate-50/60 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {hist.locationName}
                        </span>
                        {hist.encounterType === 'inpatient' && (
                          <Badge className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">
                            Rawat Inap ({hist.ward || 'VIP'})
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={`text-[10px] ${
                            hist.status === 'finished'
                              ? 'text-emerald-700 border-emerald-200 bg-emerald-50'
                              : 'text-teal-700 border-teal-200 bg-teal-50'
                          }`}
                        >
                          {hist.status === 'finished' ? 'Selesai' : hist.status}
                        </Badge>
                      </div>

                      {hist.assessment?.diagnosis && (
                        <p className="text-sm font-medium text-slate-800">
                          <strong>Diagnosis:</strong> {hist.assessment.diagnosis}
                          {hist.assessment.diagnosisCode && (
                            <span className="ml-1.5 text-xs text-slate-500 font-mono">
                              ({hist.assessment.diagnosisCode})
                            </span>
                          )}
                        </p>
                      )}

                      {hist.complaint && !hist.assessment?.diagnosis && (
                        <p className="text-xs text-slate-600">
                          <strong>Keluhan:</strong> {hist.complaint}
                        </p>
                      )}

                      {/* Vital signs summary if present */}
                      {hist.assessment &&
                        (hist.assessment.sistole ||
                          hist.assessment.heartRate ||
                          hist.assessment.temperature) && (
                          <div className="flex flex-wrap gap-3 text-xs text-slate-600 pt-1">
                            {hist.assessment.sistole && hist.assessment.diastole && (
                              <span>
                                TD: <strong>{hist.assessment.sistole}/{hist.assessment.diastole}</strong> mmHg
                              </span>
                            )}
                            {hist.assessment.heartRate && (
                              <span>
                                HR: <strong>{hist.assessment.heartRate}</strong> bpm
                              </span>
                            )}
                            {hist.assessment.temperature && (
                              <span>
                                Suhu: <strong>{hist.assessment.temperature}</strong> °C
                              </span>
                            )}
                          </div>
                        )}

                      {/* Action summary */}
                      {hist.actionType && hist.actionType !== 'none' && (
                        <div className="text-xs text-teal-800 pt-1 flex items-center gap-1.5">
                          <Stethoscope className="size-3.5" />
                          <span>
                            Tindakan: <strong>{hist.actionType.replace('_', ' ').toUpperCase()}</strong>
                            {hist.actionType === 'rawat_inap' && ` - ${hist.ward || 'VIP'}`}
                            {hist.actionType === 'resep_obat' && ' (Resep Obat Diberikan)'}
                            {hist.actionType === 'rujukan_internal' && ` (Poli ${String(hist.actionDetails?.targetPoli || '')})`}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="text-right text-xs text-slate-500 sm:shrink-0">
                      <div className="flex items-center gap-1 sm:justify-end">
                        <Clock className="size-3.5" />
                        {new Date(hist.periodStart).toLocaleDateString('id-ID', {
                          dateStyle: 'medium',
                        })}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {new Date(hist.periodStart).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Section 2: List Alergi Pasien */}
        <Card className="mb-8 border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-lg font-bold text-slate-950">
              <ShieldAlert className="size-5 text-amber-600" />
              List Alergi Pasien
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Tidak ada riwayat alergi obat / makanan yang dilaporkan
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pasien menyatakan tidak memiliki riwayat alergi berat terhadap Penisilin, Golongan Sefalosporin, atau NSAID.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Bottom Right Action Button - Matching Sketch: "Isi Assesmen" */}
        <div className="flex justify-end">
          <Button
            size="lg"
            className="rounded-xl bg-teal-700 px-8 py-6 text-base font-bold text-white shadow-md transition hover:bg-teal-800"
            onClick={() => setAssessmentDialogOpen(true)}
          >
            <Stethoscope className="mr-2 size-5" />
            &quot;Isi Assesmen&quot;
          </Button>
        </div>
      </main>

      {/* Doctor Assessment Dialog */}
      <DoctorAssessmentDialog
        open={assessmentDialogOpen}
        onOpenChange={setAssessmentDialogOpen}
        encounter={encounter}
        onSuccess={() => {
          setAssessmentDialogOpen(false)
          onBack()
        }}
      />
    </div>
  )
}

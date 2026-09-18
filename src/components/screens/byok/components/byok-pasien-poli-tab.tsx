import * as React from 'react'
import { useDispatch } from 'react-redux'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Send,
  Stethoscope,
  User,
  UserCheck,
  XCircle,
} from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { calculateAge } from '#/lib/utils'
import { getPoliDisplayName } from '#/config/poliklinik'
import { openPoliQueueRegistration } from '#/store/app-slice'
import { PoliQueueDialog } from '#/components/patients/poli-queue-dialog'
import { DoctorPrescriptionIssueDialog } from '#/components/doctor/doctor-prescription-issue-dialog'
import { DoctorReferralReviseDialog } from '#/components/doctor/doctor-referral-revise-dialog'
import type { AppDispatch } from '#/store/store'
import type { EncounterItem } from '#/services/encounter-api.service'
import type { CenterDocTab } from '../types'

interface ByokPasienPoliTabProps {
  encounters: EncounterItem[]
  onPeriksaPasien: (encounter: EncounterItem) => void
  selectedPoli?: string
  onReload?: () => void
  onOpenDocTab?: (tabDef: Omit<CenterDocTab, 'canClose'>) => void
}

type StatusFilterType =
  | 'all'
  | 'waiting'
  | 'in-progress'
  | 'issue'
  | 'referral'
  | 'finished'

export function ByokPasienPoliTab({
  encounters,
  onPeriksaPasien,
  selectedPoli,
  onReload,
  onOpenDocTab,
}: ByokPasienPoliTabProps) {
  const dispatch = useDispatch<AppDispatch>()
  const poliDisplayName = selectedPoli
    ? getPoliDisplayName(selectedPoli)
    : 'Poliklinik'

  const [searchQuery, setSearchQuery] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState<StatusFilterType>('all')
  const [isRefreshing, setIsRefreshing] = React.useState(false)

  // Dialog states for prescription issues & referral revisions
  const [selectedIssueEncounter, setSelectedIssueEncounter] =
    React.useState<EncounterItem | null>(null)
  const [issueDialogOpen, setIssueDialogOpen] = React.useState(false)
  const [selectedRejectedReferral, setSelectedRejectedReferral] =
    React.useState<EncounterItem | null>(null)
  const [referralReviseDialogOpen, setReferralReviseDialogOpen] =
    React.useState(false)

  const handleRefresh = async () => {
    setIsRefreshing(true)
    onReload?.()
    setTimeout(() => setIsRefreshing(false), 500)
  }

  // Filter encounters by search query and category
  const filteredEncounters = React.useMemo(() => {
    return encounters.filter((enc) => {
      const matchesSearch =
        !searchQuery.trim() ||
        enc.patientName.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        (enc.patientNik && enc.patientNik.includes(searchQuery.trim())) ||
        enc.queueNumber.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        (enc.complaint && enc.complaint.toLowerCase().includes(searchQuery.toLowerCase().trim()))

      if (!matchesSearch) return false

      const hasPharmacyIssue = enc.pharmacyStatus === 'issue'
      const isInternalReferral = enc.actionType === 'rujukan_internal'
      const isExternalReferral = enc.actionType === 'rujukan_eksternal'
      const isReferralRejected = isExternalReferral && enc.referralStatus === 'rejected'
      const isReferralPending = isExternalReferral && enc.referralStatus === 'pending'
      const isReferralAccepted = isExternalReferral && enc.referralStatus === 'accepted'
      const isFinished =
        (enc.status === 'finished' || isInternalReferral || isReferralAccepted) &&
        !hasPharmacyIssue &&
        !isReferralRejected

      if (statusFilter === 'waiting') {
        return enc.status === 'arrived' && !hasPharmacyIssue && !isReferralRejected
      }
      if (statusFilter === 'in-progress') {
        return enc.status === 'in-progress' && !hasPharmacyIssue && !isReferralRejected
      }
      if (statusFilter === 'issue') {
        return hasPharmacyIssue || isReferralRejected
      }
      if (statusFilter === 'referral') {
        return isInternalReferral || isExternalReferral
      }
      if (statusFilter === 'finished') {
        return isFinished
      }
      return true
    })
  }, [encounters, searchQuery, statusFilter])

  // Count stats
  const stats = React.useMemo(() => {
    let waiting = 0
    let inProgress = 0
    let issue = 0
    let referral = 0
    let finished = 0

    encounters.forEach((enc) => {
      const hasPharmacyIssue = enc.pharmacyStatus === 'issue'
      const isInternalReferral = enc.actionType === 'rujukan_internal'
      const isExternalReferral = enc.actionType === 'rujukan_eksternal'
      const isReferralRejected = isExternalReferral && enc.referralStatus === 'rejected'
      const isReferralAccepted = isExternalReferral && enc.referralStatus === 'accepted'

      if (hasPharmacyIssue || isReferralRejected) {
        issue++
      } else if (isInternalReferral || isExternalReferral) {
        referral++
      } else if (enc.status === 'finished' || isReferralAccepted) {
        finished++
      } else if (enc.status === 'in-progress') {
        inProgress++
      } else if (enc.status === 'arrived') {
        waiting++
      }
    })

    return { total: encounters.length, waiting, inProgress, issue, referral, finished }
  }, [encounters])

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-16">
      {/* Top Banner / Hero Card matching dokter-screen.tsx */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-primary/20 bg-card/80 backdrop-blur-xs shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary ring-4 ring-primary/10 shrink-0">
            <Stethoscope className="size-5.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground">
                Pemeriksaan Dokter • {poliDisplayName}
              </h1>
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-500 border border-emerald-500/20">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
                </span>
                Realtime
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Daftar antrian pemeriksaan pasien rawat jalan hari ini terintegrasi SATUSEHAT
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={() => dispatch(openPoliQueueRegistration())}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-semibold gap-1.5 text-xs shadow-xs cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>Tambah Antrian</span>
          </Button>

          <Button
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            title="Segarkan daftar pasien"
            className="rounded-xl border-border hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
          >
            <RefreshCw className={`size-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Main List Pasien Card */}
      <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-border/70 p-4 space-y-3.5 bg-muted/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama pasien, NIK, keluhan, atau nomor antrian..."
                className="pl-9 h-9 text-xs bg-background border-border/80 rounded-xl focus-visible:ring-primary/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <Badge variant="outline" className="text-muted-foreground border-border text-xs font-mono w-fit">
              Menampilkan {filteredEncounters.length} dari {stats.total} Pasien
            </Badge>
          </div>

          {/* Filter Pills Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                statusFilter === 'all'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <span>Semua</span>
              <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
                {stats.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('waiting')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                statusFilter === 'waiting'
                  ? 'bg-amber-500 text-white font-semibold shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <span>Menunggu</span>
              <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
                {stats.waiting}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('in-progress')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                statusFilter === 'in-progress'
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <span>Sedang Diperiksa</span>
              <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
                {stats.inProgress}
              </span>
            </button>

            {stats.issue > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter('issue')}
                className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  statusFilter === 'issue'
                    ? 'bg-rose-500 text-white font-semibold shadow-xs'
                    : 'bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20'
                }`}
              >
                <AlertTriangle className="size-3" />
                <span>Ada Kendala</span>
                <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
                  {stats.issue}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setStatusFilter('referral')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                statusFilter === 'referral'
                  ? 'bg-sky-500 text-white font-semibold shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <span>Rujukan</span>
              <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
                {stats.referral}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('finished')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                statusFilter === 'finished'
                  ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                  : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <span>Selesai</span>
              <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
                {stats.finished}
              </span>
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredEncounters.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-2.5 p-8 text-center">
              <Clock className="size-10 text-muted-foreground/30" />
              <p className="font-semibold text-foreground text-sm">
                {searchQuery ? 'Tidak ada pasien yang cocok dengan pencarian' : 'Belum ada antrian pasien'}
              </p>
              <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
                {searchQuery
                  ? 'Silakan periksa kembali kata kunci pencarian nama atau NIK pasien.'
                  : 'Pasien yang didaftarkan ke poliklinik atau melalui AI triase akan otomatis muncul di sini.'}
              </p>
              {!searchQuery && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => dispatch(openPoliQueueRegistration())}
                  className="mt-2 text-xs rounded-xl gap-1.5 font-medium border-primary/30 text-primary hover:bg-primary/10"
                >
                  <Plus className="size-3.5" />
                  Daftarkan Pasien Baru ke Antrian
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/80 bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 w-20">
                      Antrian
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Identitas Pasien & Keluhan
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Poliklinik
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Status Pelayanan
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Tindakan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredEncounters.map((encounter) => {
                    const hasPharmacyIssue = encounter.pharmacyStatus === 'issue'
                    const isInternalReferral = encounter.actionType === 'rujukan_internal'
                    const isExternalReferral = encounter.actionType === 'rujukan_eksternal'
                    const isReferralRejected = isExternalReferral && encounter.referralStatus === 'rejected'
                    const isReferralPending = isExternalReferral && encounter.referralStatus === 'pending'
                    const isReferralAccepted = isExternalReferral && encounter.referralStatus === 'accepted'

                    const isFinished =
                      (encounter.status === 'finished' || isInternalReferral || isReferralAccepted) &&
                      !hasPharmacyIssue &&
                      !isReferralRejected

                    return (
                      <tr
                        key={encounter.id}
                        className={`transition-colors ${
                          hasPharmacyIssue
                            ? 'bg-amber-500/10 border-l-4 border-amber-500'
                            : isReferralRejected
                              ? 'bg-rose-500/10 border-l-4 border-rose-500'
                              : isReferralPending
                                ? 'bg-sky-500/5'
                                : isInternalReferral
                                  ? 'bg-cyan-500/5'
                                  : isFinished
                                    ? 'hover:bg-muted/30 opacity-90'
                                    : 'hover:bg-muted/50'
                        }`}
                      >
                        {/* Queue Number */}
                        <td className="px-5 py-3.5 font-bold text-primary text-base font-mono align-top pt-4">
                          {encounter.queueNumber}
                        </td>

                        {/* Patient Info & Complaint */}
                        <td className="px-5 py-3.5 align-top">
                          <div className="font-semibold text-foreground text-sm flex items-center gap-2 flex-wrap">
                            <span>{encounter.patientName}</span>
                            {hasPharmacyIssue && (
                              <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/40 font-bold text-[10px] px-2 py-0">
                                Resep Bermasalah
                              </Badge>
                            )}
                            {isReferralRejected && (
                              <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/40 font-bold text-[10px] px-2 py-0">
                                Rujukan Ditolak
                              </Badge>
                            )}
                          </div>

                          <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-1 flex-wrap font-sans">
                            {encounter.patientBirthDate && (
                              <span className="font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20 text-[10px]">
                                {calculateAge(encounter.patientBirthDate)}
                              </span>
                            )}
                            {encounter.patientGender && (
                              <span className="capitalize">
                                {encounter.patientGender === 'male' || encounter.patientGender === 'laki-laki'
                                  ? 'Laki-laki'
                                  : 'Perempuan'}
                              </span>
                            )}
                            {encounter.patientNik && (
                              <span className="font-mono text-muted-foreground/80">
                                NIK: {encounter.patientNik}
                              </span>
                            )}
                          </div>

                          {/* Initial Complaint / Anamnesis */}
                          {encounter.complaint && (
                            <div className="mt-1 text-[11px] text-foreground/80 bg-muted/30 px-2.5 py-1 rounded-lg border border-border/40 inline-block max-w-md">
                              <span className="font-medium text-muted-foreground">Keluhan: </span>
                              <span>"{encounter.complaint}"</span>
                            </div>
                          )}
                        </td>

                        {/* Poliklinik Location */}
                        <td className="px-5 py-3.5 text-muted-foreground text-xs align-top pt-4">
                          <span className="font-medium text-foreground">{encounter.locationName}</span>
                        </td>

                        {/* Status Badges matching dokter-screen.tsx */}
                        <td className="px-5 py-3.5 align-top pt-4">
                          {hasPharmacyIssue ? (
                            <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/40 font-bold gap-1 text-[11px]">
                              <AlertTriangle className="size-3" />
                              Resep Bermasalah
                            </Badge>
                          ) : isInternalReferral ? (
                            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/40 font-bold gap-1 text-[11px]">
                              <ArrowRight className="size-3" />
                              Pindah ke Poli {encounter.referralTargetLocationName || encounter.referralTargetLocation}
                            </Badge>
                          ) : isReferralRejected ? (
                            <Badge
                              className="bg-rose-500/20 text-rose-400 border-rose-500/40 font-bold gap-1 text-[11px]"
                              title={encounter.referralRejectionReason || ''}
                            >
                              <XCircle className="size-3" />
                              Rujukan Ditolak RS B
                            </Badge>
                          ) : isReferralPending ? (
                            <Badge className="bg-sky-500/20 text-sky-400 border-sky-500/40 font-bold gap-1 text-[11px]">
                              <Clock className="size-3" />
                              Rujukan Menunggu RS B
                            </Badge>
                          ) : isReferralAccepted ? (
                            <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/40 font-bold gap-1 text-[11px]">
                              <CheckCircle2 className="size-3" />
                              Rujukan Diterima RS B
                            </Badge>
                          ) : encounter.status === 'arrived' ? (
                            <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[11px]">
                              Menunggu
                            </Badge>
                          ) : encounter.status === 'in-progress' ? (
                            <Badge className="bg-primary/20 text-primary border-primary/30 text-[11px] font-semibold">
                              Sedang Diperiksa
                            </Badge>
                          ) : encounter.status === 'finished' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[11px]">
                              Selesai
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[11px]">
                              {encounter.status}
                            </Badge>
                          )}
                        </td>

                        {/* Actions Column matching dokter-screen.tsx */}
                        <td className="px-5 py-3.5 text-right align-top pt-4">
                          {hasPharmacyIssue ? (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedIssueEncounter(encounter)
                                setIssueDialogOpen(true)
                              }}
                              className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs text-xs gap-1.5 cursor-pointer"
                            >
                              <AlertTriangle className="size-3.5" />
                              <span>Lihat Detail / Edit Resep</span>
                            </Button>
                          ) : isReferralRejected ? (
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedRejectedReferral(encounter)
                                setReferralReviseDialogOpen(true)
                              }}
                              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-xs text-xs gap-1.5 cursor-pointer"
                            >
                              <Send className="size-3.5" />
                              <span>Ubah / Pindah Rujukan</span>
                            </Button>
                          ) : isInternalReferral ? (
                            <Button
                              size="sm"
                              disabled
                              variant="outline"
                              className="rounded-xl bg-cyan-500/10 font-semibold text-cyan-400 border-cyan-500/30 opacity-90 cursor-not-allowed text-xs"
                            >
                              Pindah Poli
                            </Button>
                          ) : isReferralPending ? (
                            <Button
                              size="sm"
                              disabled
                              variant="outline"
                              className="rounded-xl bg-sky-500/10 font-semibold text-sky-400 border-sky-500/30 opacity-90 cursor-not-allowed text-xs"
                            >
                              Menunggu RS B
                            </Button>
                          ) : isFinished ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => onPeriksaPasien(encounter)}
                              className="rounded-xl bg-emerald-500/10 font-semibold text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 text-xs gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="size-3.5 text-emerald-500" />
                              <span>Lihat Rekam Medis</span>
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => onPeriksaPasien(encounter)}
                              className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-xs text-xs gap-1.5 cursor-pointer active:scale-95 transition"
                            >
                              <UserCheck className="size-3.5" />
                              <span>{encounter.status === 'in-progress' ? 'Lanjutkan Periksa' : 'Periksa Pasien'}</span>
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

      {/* Poli Queue Registration Dialog */}
      <PoliQueueDialog onSuccess={onReload} />

      {/* Doctor Prescription Issue & Revision Dialog */}
      <DoctorPrescriptionIssueDialog
        open={issueDialogOpen}
        onOpenChange={setIssueDialogOpen}
        encounter={selectedIssueEncounter}
        onSuccess={() => onReload?.()}
      />

      {/* Doctor Referral Revision / Re-route Dialog */}
      <DoctorReferralReviseDialog
        open={referralReviseDialogOpen}
        onOpenChange={setReferralReviseDialogOpen}
        encounter={selectedRejectedReferral}
        onSuccess={() => onReload?.()}
      />
    </div>
  )
}

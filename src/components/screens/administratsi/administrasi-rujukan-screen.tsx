import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileSearch,
  FileText,
  Inbox,
  RefreshCw,
  Search,
  Send,
  Stethoscope,
  User,
  XCircle,
} from 'lucide-react'
import { useDispatch } from 'react-redux'
import { toast } from 'sonner'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent } from '#/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Label } from '#/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { Textarea } from '#/components/ui/textarea'
import { authClient } from '#/lib/auth-client'
import { broadcastQueueUpdate, subscribeToQueueUpdates } from '#/lib/realtime-events'
import { calculateAge } from '#/lib/utils'
import {
  acceptReferral,
  fetchEncounters,
  rejectReferral,
} from '#/services/encounter-api.service'
import { setAdministrasiView } from '#/store/app-slice'

import type { EncounterItem } from '#/services/encounter-api.service'
import type { AppDispatch } from '#/store/store'

export function AdministrasiRujukanScreen() {
  const dispatch = useDispatch<AppDispatch>()
  const { data: session } = authClient.useSession()
  const userOrg = (session?.user as Record<string, unknown> | undefined)?.satusehatOrganization || 'B'

  const [referrals, setReferrals] = useState<EncounterItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedReferral, setSelectedReferral] = useState<EncounterItem | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogMode, setDialogMode] = useState<'view' | 'reject'>('view')
  const [rejectionReason, setRejectionReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadData = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const data = await fetchEncounters({
        incomingReferrals: true,
      })
      setReferrals(data)
    } catch {
      if (!silent) toast.error('Gagal memuat daftar permintaan rujukan')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    loadData()

    const unsubscribe = subscribeToQueueUpdates((event) => {
      loadData(true)
      if (event?.type === 'REFERRAL_CREATED') {
        toast.info(
          `Permintaan rujukan baru masuk untuk pasien ${event.patientName || ''}!`,
        )
      }
    })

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

  const handleOpenReferral = (refItem: EncounterItem) => {
    setSelectedReferral(refItem)
    setDialogMode('view')
    setRejectionReason('')
    setDialogOpen(true)
  }

  const handleAccept = async () => {
    if (!selectedReferral) return
    setSubmitting(true)
    try {
      await acceptReferral(selectedReferral.id, selectedReferral.referralSchedule || undefined)
      broadcastQueueUpdate({
        type: 'REFERRAL_ACCEPTED',
        encounterId: selectedReferral.id,
        patientName: selectedReferral.patientName,
      })
      toast.success(
        `Rujukan pasien ${selectedReferral.patientName} berhasil DITERIMA dan dimasukkan ke antrian poli tujuan!`,
      )
      setDialogOpen(false)
      loadData(true)
    } catch {
      toast.error('Gagal menerima permintaan rujukan')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReject = async () => {
    if (!selectedReferral) return
    if (!rejectionReason.trim()) {
      toast.error('Silakan isi alasan penolakan rujukan terlebih dahulu')
      return
    }

    setSubmitting(true)
    try {
      await rejectReferral(selectedReferral.id, rejectionReason.trim())
      broadcastQueueUpdate({
        type: 'REFERRAL_REJECTED',
        encounterId: selectedReferral.id,
        patientName: selectedReferral.patientName,
        message: rejectionReason.trim(),
      })
      toast.warning(
        `Rujukan pasien ${selectedReferral.patientName} telah DITOLAK. Dokter pengirim telah dinotifikasi.`,
      )
      setDialogOpen(false)
      loadData(true)
    } catch {
      toast.error('Gagal menolak rujukan')
    } finally {
      setSubmitting(false)
    }
  }

  const goBack = () => {
    dispatch(setAdministrasiView('home'))
  }

  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 lg:px-8 bg-slate-50/50"
    >
      <div className="mx-auto max-w-6xl">
        {/* Top Header Card */}
        <div className="mb-6 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={goBack}
            className="gap-2 bg-white text-slate-700 hover:bg-slate-100 rounded-xl"
          >
            <ArrowLeft className="size-4" /> Kembali ke Home
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData()}
            disabled={loading}
            className="gap-2 bg-white border-slate-200"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan Data
          </Button>
        </div>

        <Card className="overflow-hidden border-2 border-slate-200 bg-white shadow-sm rounded-3xl">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 ring-8 ring-teal-50/50">
                <FileSearch className="size-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-extrabold tracking-tight text-slate-950">
                    Daftar Permintaan Rujukan Masuk
                  </h2>
                  <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <span className="relative flex size-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex size-2 rounded-full bg-emerald-500"></span>
                    </span>
                    Realtime
                  </div>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Permintaan rujukan eksternal dari faskes luar (RS A) untuk pelayanan di RS B
                </p>
              </div>
            </div>

            <Badge
              variant="outline"
              className="w-fit border-teal-300 bg-teal-50 text-teal-800 font-bold px-3 py-1"
            >
              {referrals.length} Permintaan
            </Badge>
          </div>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50/80 hover:bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <TableHead className="w-16 px-6 py-4">No</TableHead>
                    <TableHead className="px-6 py-4">Pasien</TableHead>
                    <TableHead className="px-6 py-4">Faskes & Poli Pengirim</TableHead>
                    <TableHead className="px-6 py-4">Poli Tujuan & Jadwal</TableHead>
                    <TableHead className="px-6 py-4">Status Rujukan</TableHead>
                    <TableHead className="px-6 py-4 text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100">
                  {loading && referrals.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-64 text-center">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <RefreshCw className="size-6 animate-spin text-slate-400" />
                          <p className="text-sm text-slate-500 font-medium">Memuat data rujukan...</p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : referrals.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-72 text-center">
                        <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                          <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                            <Inbox className="size-7" aria-hidden="true" />
                          </div>
                          <h3 className="font-bold text-slate-900 text-base">
                            Belum ada permintaan rujukan
                          </h3>
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            Permintaan rujukan dari dokter RS lain akan muncul di sini secara realtime.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    referrals.map((refItem, idx) => {
                      const isPending = refItem.referralStatus === 'pending'
                      const isAccepted = refItem.referralStatus === 'accepted'
                      const isRejected = refItem.referralStatus === 'rejected'

                      return (
                        <tr
                          key={refItem.id}
                          className={`transition-colors hover:bg-slate-50/80 ${
                            isPending
                              ? 'bg-amber-50/40'
                              : isAccepted
                                ? 'bg-emerald-50/30'
                                : 'bg-rose-50/30'
                          }`}
                        >
                          <td className="px-6 py-4 font-mono font-bold text-slate-700">
                            {idx + 1}
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-bold text-slate-900 text-base">
                              {refItem.patientName}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                              {refItem.patientBirthDate && (
                                <span className="font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 text-[11px]">
                                  {calculateAge(refItem.patientBirthDate)}
                                </span>
                              )}
                              {refItem.patientNik && (
                                <span>NIK: {refItem.patientNik}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-slate-800">
                              RS A (Fasilitas Pengirim)
                            </div>
                            <div className="text-xs text-slate-500">
                              Poli: {refItem.locationName}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-semibold text-teal-800">
                              {refItem.referralTargetLocationName || refItem.referralTargetLocation}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <Calendar className="size-3 text-slate-400" />
                              Jadwal: {refItem.referralSchedule || 'Hari Ini'}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {isPending ? (
                              <Badge className="bg-amber-100 text-amber-900 border-amber-300 font-bold gap-1">
                                <Clock className="size-3" />
                                Menunggu Konfirmasi
                              </Badge>
                            ) : isAccepted ? (
                              <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-bold gap-1">
                                <CheckCircle2 className="size-3" />
                                Diterima
                              </Badge>
                            ) : (
                              <Badge className="bg-rose-100 text-rose-900 border-rose-300 font-bold gap-1">
                                <XCircle className="size-3" />
                                Ditolak
                              </Badge>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <Button
                              size="sm"
                              onClick={() => handleOpenReferral(refItem)}
                              className={`rounded-xl font-bold px-4 py-2 ${
                                isPending
                                  ? 'bg-slate-900 text-white hover:bg-slate-950 shadow-sm'
                                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              }`}
                            >
                              {isPending ? 'Konfirmasi' : 'Detail'}
                            </Button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Referral Detail & Confirmation Dialog */}
      {selectedReferral && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-lg bg-white p-6 shadow-2xl rounded-3xl border border-slate-200">
            {dialogMode === 'view' ? (
              <div className="space-y-5">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
                    <Building2 className="size-6 text-teal-700" />
                    Konfirmasi Permintaan Rujukan Pasien
                  </DialogTitle>
                  <DialogDescription>
                    Pemeriksaan berkas rujukan masuk dari faskes pengirim
                  </DialogDescription>
                </DialogHeader>

                {/* Patient Summary Card */}
                <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div>
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        Pasien Rujukan
                      </span>
                      <h3 className="font-bold text-slate-900 text-base">
                        {selectedReferral.patientName}
                      </h3>
                    </div>
                    {selectedReferral.patientBirthDate && (
                      <Badge variant="outline" className="bg-white text-emerald-800 border-emerald-300">
                        {calculateAge(selectedReferral.patientBirthDate)}
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500">Asal Rujukan:</span>
                      <div className="font-semibold text-slate-800">
                        RS A ({selectedReferral.locationName})
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">Poli Tujuan:</span>
                      <div className="font-semibold text-teal-800">
                        {selectedReferral.referralTargetLocationName || selectedReferral.referralTargetLocation}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">Jadwal Rujukan:</span>
                      <div className="font-semibold text-slate-800">
                        {selectedReferral.referralSchedule || 'Hari Ini'}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">Dokter Perujuk:</span>
                      <div className="font-semibold text-slate-800">
                        {selectedReferral.practitionerName || 'dr. Pemeriksa'}
                      </div>
                    </div>
                  </div>

                  {selectedReferral.assessment?.diagnosis && (
                    <div className="pt-2 border-t border-dashed border-slate-200 text-xs">
                      <span className="text-slate-500">Diagnosis Klinis:</span>
                      <div className="font-semibold text-slate-800">
                        {selectedReferral.assessment.diagnosis}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-dashed border-slate-200 text-xs">
                    <span className="text-slate-500">Alasan Rujukan dari Dokter:</span>
                    <div className="font-medium text-slate-800 bg-white p-2.5 rounded-xl border border-slate-200 mt-1 leading-relaxed">
                      &quot;{selectedReferral.referralReason || 'Pemeriksaan dan evaluasi medis lebih lanjut.'}&quot;
                    </div>
                  </div>

                  {selectedReferral.referralRejectionReason && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-900">
                      <span className="font-bold text-rose-800">Alasan Penolakan:</span> {selectedReferral.referralRejectionReason}
                    </div>
                  )}
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-between gap-3 pt-2">
                  {selectedReferral.referralStatus === 'pending' ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => setDialogMode('reject')}
                        className="flex-1 rounded-xl border-2 border-rose-300 bg-rose-50/70 text-rose-900 font-bold hover:bg-rose-100 py-5"
                      >
                        Tolak Rujukan
                      </Button>
                      <Button
                        type="button"
                        disabled={submitting}
                        onClick={handleAccept}
                        className="flex-1 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold py-5 shadow-sm gap-1.5"
                      >
                        <CheckCircle2 className="size-4" />
                        {submitting ? 'Menyimpan...' : 'Terima Rujukan'}
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setDialogOpen(false)}
                      className="w-full rounded-xl border-slate-200 text-slate-700 font-bold py-4"
                    >
                      Tutup
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              /* Reject Reason Input Sub-view */
              <div className="space-y-5">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-xl font-bold text-rose-700">
                    <AlertCircle className="size-6 text-rose-600" />
                    Penolakan Permintaan Rujukan
                  </DialogTitle>
                  <DialogDescription>
                    Berikan alasan penolakan rujukan untuk disampaikan ke dokter perujuk (RS A)
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-slate-800">
                    Alasan Penolakan *
                  </Label>
                  <Textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="Contoh: Kuota poliklinik tujuan penuh pada jadwal tersebut / Dokter spesialis berhalangan..."
                    rows={4}
                    className="w-full text-sm font-medium border-slate-200 focus:border-rose-500 focus:ring-rose-500 rounded-xl"
                  />
                  <p className="text-[11px] text-slate-400">
                    Alasan ini akan otomatis tampil di layar dokter perujuk sehingga dokter dapat memindahkan rujukan ke RS/poli lain.
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={() => setDialogMode('view')}
                    className="flex-1 rounded-xl border-2 border-slate-300 text-slate-700 font-bold hover:bg-slate-100 py-5"
                  >
                    Kembali
                  </Button>
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={handleReject}
                    className="flex-1 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold py-5 shadow-sm gap-1.5"
                  >
                    <Send className="size-4" />
                    {submitting ? 'Mengirim...' : 'Kirim Penolakan'}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </main>
  )
}

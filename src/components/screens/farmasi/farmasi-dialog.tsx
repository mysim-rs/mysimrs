import React, { useState, useEffect } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  PackageCheck,
  Pill,
  Send,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { Badge } from '#/components/ui/badge'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import {
  completePharmacyDispense,
  preparePharmacyMedication,
  reportPharmacyIssue,
} from '#/services/encounter-api.service'

import type { EncounterItem } from '#/services/encounter-api.service'

interface FarmasiDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  encounter: EncounterItem | null
  onSuccess: () => void
}

export function FarmasiDialog({
  open,
  onOpenChange,
  encounter,
  onSuccess,
}: FarmasiDialogProps) {
  const [step, setStep] = useState<'view_prescription' | 'report_issue'>('view_prescription')
  const [issueMessage, setIssueMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (open) {
      setStep('view_prescription')
      setIssueMessage('')
    }
  }, [open, encounter])

  if (!encounter) return null

  const isPrepared = encounter.pharmacyStatus === 'prepared'
  const isCompleted = encounter.pharmacyStatus === 'completed'

  // Stage 1 Verification: Pharmacist marks medication as prepared & ready for pickup
  const handlePrepareMedication = async () => {
    setSubmitting(true)
    try {
      await preparePharmacyMedication(encounter.id)
      broadcastQueueUpdate({
        type: 'PHARMACY_PREPARED',
        encounterId: encounter.id,
        patientName: encounter.patientName,
      })
      toast.success(
        `Obat untuk pasien ${encounter.patientName} selesai disiapkan & siap diambil!`,
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('Gagal memverifikasi penyiapan obat')
    } finally {
      setSubmitting(false)
    }
  }

  // Stage 2 Verification: Pharmacist completes handing over / dispensing the medication
  const handleCompleteDispense = async () => {
    setSubmitting(true)
    try {
      await completePharmacyDispense(encounter.id)
      broadcastQueueUpdate({
        type: 'PHARMACY_COMPLETED',
        encounterId: encounter.id,
        patientName: encounter.patientName,
      })
      toast.success(
        `Penyerahan obat untuk pasien ${encounter.patientName} selesai & dicatat ke SATUSEHAT MedicationDispense!`,
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('Gagal menyelesaikan penyerahan obat')
    } finally {
      setSubmitting(false)
    }
  }

  // Pharmacist reports prescription issue to doctor
  const handleSendIssue = async () => {
    if (!issueMessage.trim()) {
      toast.error('Silakan isi pesan masalah obat terlebih dahulu')
      return
    }

    setSubmitting(true)
    try {
      await reportPharmacyIssue(encounter.id, issueMessage.trim())
      broadcastQueueUpdate({
        type: 'PHARMACY_ISSUE',
        encounterId: encounter.id,
        patientName: encounter.patientName,
        message: issueMessage.trim(),
      })
      toast.warning(
        `Notifikasi masalah resep obat untuk pasien ${encounter.patientName} telah dikirimkan ke dokter!`,
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('Gagal mengirimkan notifikasi masalah obat')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md bg-white p-6 shadow-2xl rounded-3xl border border-slate-200">
        {step === 'view_prescription' ? (
          /* Following Sketch: dialog.png - Left View */
          <div className="flex flex-col items-center space-y-5">
            {/* Header: antrian 001 */}
            <div className="w-full flex items-center justify-between">
              <div className="w-full text-center">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                  antrian
                </span>
                <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight font-mono">
                  {encounter.pharmacyQueueNumber ||
                    (encounter.encounterType === 'inpatient'
                      ? `${encounter.queueNumber}-R`
                      : encounter.queueNumber)}
                </h1>
              </div>
            </div>

            {/* Resep Obat Card - Matches sketch 'Resep Obat' */}
            <div className="w-full rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-3 min-h-[220px] flex flex-col justify-between shadow-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Resep Obat
                  </span>
                  <Badge variant="outline" className="text-teal-700 bg-teal-50 border-teal-200 text-[11px]">
                    {encounter.locationName}
                  </Badge>
                </div>

                <div className="text-xs space-y-0.5">
                  <div className="font-bold text-slate-900 text-sm">
                    {encounter.patientName}
                  </div>
                  {encounter.assessment?.diagnosis && (
                    <div className="text-slate-600">
                      Diagnosis: <strong>{encounter.assessment.diagnosis}</strong>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-dashed border-slate-200">
                  <div className="text-xs font-mono whitespace-pre-line text-slate-800 bg-slate-50 p-3 rounded-xl border border-slate-200 leading-relaxed font-semibold">
                    {encounter.prescription ||
                      (encounter.actionDetails?.prescription as string) ||
                      'Paracetamol 500mg 3x1 tablet sesudah makan\nAmoxicillin 500mg 3x1 tablet sesudah makan'}
                  </div>
                </div>

                {encounter.pharmacyStatus === 'revised' && (
                  <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-2 text-[11px] text-indigo-800 font-semibold flex items-center gap-1.5">
                    <Pill className="size-3.5 text-indigo-600 shrink-0" />
                    Resep telah direvisi oleh dokter pemeriksa
                  </div>
                )}

                {isPrepared && (
                  <div className="rounded-lg bg-teal-50 border border-teal-200 p-2 text-[11px] text-teal-800 font-semibold flex items-center gap-1.5">
                    <PackageCheck className="size-3.5 text-teal-600 shrink-0" />
                    Tahap 1: Obat sudah selesai disiapkan & siap diambil
                  </div>
                )}

                {isCompleted && (
                  <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-[11px] text-emerald-800 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0" />
                    Tahap 2: Obat telah selesai diserahkan ke pasien
                  </div>
                )}
              </div>

              <div className="text-[11px] text-slate-400 text-right">
                Dokter: {encounter.practitionerName || 'dr. Pemeriksa'}
              </div>
            </div>

            {/* Bottom Actions - 2-Stage Verification */}
            <div className="w-full flex items-center justify-between gap-3 pt-2">
              {isCompleted ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  className="w-full rounded-xl border-2 border-slate-200 text-slate-700 font-bold py-5"
                >
                  Tutup
                </Button>
              ) : isPrepared ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={() => setStep('report_issue')}
                    className="flex-1 rounded-xl border-2 border-amber-300 bg-amber-50/60 text-amber-900 font-bold hover:bg-amber-100 hover:text-amber-950 py-5"
                  >
                    &quot;Obat bermasalah&quot;
                  </Button>
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={handleCompleteDispense}
                    className="flex-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-5 shadow-sm gap-1.5"
                  >
                    <CheckCircle2 className="size-4" />
                    {submitting ? 'Menyimpan...' : '"Selesai Diserahkan"'}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={submitting}
                    onClick={() => setStep('report_issue')}
                    className="flex-1 rounded-xl border-2 border-amber-300 bg-amber-50/60 text-amber-900 font-bold hover:bg-amber-100 hover:text-amber-950 py-5"
                  >
                    &quot;Obat bermasalah&quot;
                  </Button>
                  <Button
                    type="button"
                    disabled={submitting}
                    onClick={handlePrepareMedication}
                    className="flex-1 rounded-xl bg-slate-900 hover:bg-slate-950 text-white font-bold py-5 shadow-sm gap-1.5"
                  >
                    <PackageCheck className="size-4" />
                    {submitting ? 'Menyimpan...' : '"Selesai Disiapkan"'}
                  </Button>
                </>
              )}
            </div>
          </div>
        ) : (
          /* Following Sketch: dialog.png - Right View */
          <div className="flex flex-col items-center space-y-5">
            {/* Header: antrian 001 */}
            <div className="w-full text-center">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-widest">
                antrian
              </span>
              <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight font-mono">
                {encounter.pharmacyQueueNumber ||
                  (encounter.encounterType === 'inpatient'
                    ? `${encounter.queueNumber}-R`
                    : encounter.queueNumber)}
              </h1>
            </div>

            {/* Message Masalah Card - Matches sketch 'Message Masalah' */}
            <div className="w-full rounded-2xl border-2 border-slate-300 bg-white p-5 space-y-3 min-h-[220px] flex flex-col justify-between shadow-xs">
              <div className="space-y-2">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1">
                    <AlertTriangle className="size-3.5" /> Message Masalah
                  </span>
                  <span className="text-xs text-slate-500">Kirim ke Dokter</span>
                </div>

                <div className="pt-1">
                  <Textarea
                    value={issueMessage}
                    onChange={(e) => setIssueMessage(e.target.value)}
                    placeholder="Tuliskan kendala obat (misal: stok amoxicillin habis / dosis perlu penyesuaian)..."
                    rows={5}
                    className="w-full text-sm font-medium border-slate-200 focus:border-amber-500 focus:ring-amber-500 rounded-xl"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-400">
                Pesan akan langsung muncul sebagai notifikasi popup/toast di layar dokter.
              </p>
            </div>

            {/* Bottom Actions - Matches sketch ["Back"] ["Send"] */}
            <div className="w-full flex items-center justify-between gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setStep('view_prescription')}
                className="flex-1 rounded-xl border-2 border-slate-300 text-slate-700 font-bold hover:bg-slate-100 py-5"
              >
                &quot;Back&quot;
              </Button>
              <Button
                type="button"
                disabled={submitting}
                onClick={handleSendIssue}
                className="flex-1 rounded-xl bg-slate-900 hover:bg-slate-950 text-white font-bold py-5 shadow-sm flex items-center justify-center gap-1.5"
              >
                <Send className="size-4" />
                {submitting ? 'Mengirim...' : '"Send"'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

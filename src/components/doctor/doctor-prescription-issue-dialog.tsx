import React, { useState, useEffect } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Pill,
  Send,
  Stethoscope,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { Label } from '#/components/ui/label'
import { Textarea } from '#/components/ui/textarea'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import { revisePrescription } from '#/services/encounter-api.service'

import type { EncounterItem } from '#/services/encounter-api.service'

interface DoctorPrescriptionIssueDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  encounter: EncounterItem | null
  onSuccess: () => void
}

export function DoctorPrescriptionIssueDialog({
  open,
  onOpenChange,
  encounter,
  onSuccess,
}: DoctorPrescriptionIssueDialogProps) {
  const [step, setStep] = useState<'view_issue' | 'edit_prescription'>('view_issue')
  const [revisedPrescription, setRevisedPrescription] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (encounter) {
      setRevisedPrescription(encounter.prescription || '')
      setStep('view_issue')
    }
  }, [encounter, open])

  if (!encounter) return null

  const handleReviseSubmit = async () => {
    if (!revisedPrescription.trim()) {
      toast.error('Daftar resep obat tidak boleh kosong')
      return
    }

    setSubmitting(true)
    try {
      await revisePrescription(encounter.id, revisedPrescription.trim())
      broadcastQueueUpdate({
        type: 'PRESCRIPTION_REVISED',
        encounterId: encounter.id,
        patientName: encounter.patientName,
      })
      toast.success(
        `Revisi resep untuk pasien ${encounter.patientName} berhasil dikirim ke Farmasi!`,
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('Gagal mengirim revisi resep')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white p-6 shadow-2xl rounded-2xl">
        {step === 'view_issue' ? (
          <div className="space-y-5">
            <DialogHeader>
              <div className="flex items-center gap-2 text-amber-800">
                <div className="flex size-10 items-center justify-center rounded-xl bg-amber-100 ring-4 ring-amber-50">
                  <AlertTriangle className="size-5 text-amber-700" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Konfirmasi Masalah Resep Obat dari Farmasi
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    Pasien: <strong className="text-slate-800">{encounter.patientName}</strong> • No. Antrian {encounter.pharmacyQueueNumber || encounter.queueNumber}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            {/* Farmasi Message Box */}
            <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 space-y-2 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900 uppercase tracking-wide">
                <AlertTriangle className="size-4 text-amber-600" />
                Catatan Masalah dari Petugas Farmasi:
              </div>
              <p className="text-sm font-semibold text-amber-950 bg-white/80 p-3 rounded-lg border border-amber-200">
                {encounter.pharmacyIssueMessage || 'Terdapat ketidaksesuaian/stok kosong pada resep obat pasien ini.'}
              </p>
            </div>

            {/* Previous Examination Summary */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Stethoscope className="size-3.5 text-teal-600" />
                Detail Pemeriksaan Sebelumnya
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500">Diagnosis Utama:</span>
                  <p className="font-semibold text-slate-900">
                    {encounter.assessment?.diagnosis || encounter.complaint || '-'}
                  </p>
                  {encounter.assessment?.diagnosisCode && (
                    <span className="text-[11px] font-mono text-emerald-700 font-bold">
                      ICD-10: {encounter.assessment.diagnosisCode}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-500">Tanda Vital (TTV):</span>
                  <p className="font-medium text-slate-800">
                    TD: {encounter.assessment?.sistole || 120}/{encounter.assessment?.diastole || 80} mmHg • Suhu: {encounter.assessment?.temperature || 36.5}°C
                  </p>
                  <p className="text-slate-600 text-[11px]">
                    Nadi: {encounter.assessment?.heartRate || 80} bpm • RR: {encounter.assessment?.respiratoryRate || 18}x/m
                  </p>
                </div>
              </div>

              {encounter.assessment?.notes && (
                <div className="pt-2 border-t border-slate-200 text-xs">
                  <span className="text-slate-500">Catatan Dokter:</span>
                  <p className="font-medium text-slate-800">{encounter.assessment.notes}</p>
                </div>
              )}
            </div>

            {/* Current Prescription */}
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Pill className="size-3.5 text-indigo-600" />
                Resep Obat yang Dikirim Sebelumnya:
              </Label>
              <div className="p-3 bg-slate-100 rounded-lg border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-line">
                {encounter.prescription || 'Belum ada data resep'}
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="text-slate-600"
              >
                Tutup
              </Button>
              <Button
                className="bg-amber-600 text-white hover:bg-amber-700 font-semibold"
                onClick={() => setStep('edit_prescription')}
              >
                <Pill className="mr-1.5 size-4" />
                Edit Resep Obat
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-5">
            <DialogHeader>
              <div className="flex items-center gap-2 text-indigo-800">
                <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-100 ring-4 ring-indigo-50">
                  <Pill className="size-5 text-indigo-700" />
                </div>
                <div>
                  <DialogTitle className="text-lg font-bold text-slate-900">
                    Edit & Revisi Resep Obat Pasien
                  </DialogTitle>
                  <DialogDescription className="text-xs text-slate-500">
                    Pasien: <strong className="text-slate-800">{encounter.patientName}</strong>
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900">
              <strong>Pesan Farmasi:</strong> {encounter.pharmacyIssueMessage}
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold text-slate-800">
                Daftar Resep Obat yang Telah Disesuaikan *
              </Label>
              <Textarea
                value={revisedPrescription}
                onChange={(e) => setRevisedPrescription(e.target.value)}
                placeholder="Tuliskan nama obat, dosis baru, dan aturan pakai..."
                rows={6}
                className="font-mono text-sm bg-white"
              />
              <p className="text-[11px] text-slate-500">
                Revisi ini akan langsung diperbarui di SATUSEHAT MedicationRequest dan diteruskan ke petugas Farmasi.
              </p>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between pt-2">
              <Button
                variant="outline"
                onClick={() => setStep('view_issue')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                className="bg-teal-700 text-white hover:bg-teal-800 font-bold"
                onClick={handleReviseSubmit}
                disabled={submitting}
              >
                {submitting ? 'Mengirim Revisi...' : 'Submit & Kirim ke Farmasi'}
                <Send className="ml-1.5 size-4" />
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

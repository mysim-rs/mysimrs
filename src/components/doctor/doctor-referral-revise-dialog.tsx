import React, { useState, useEffect } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Calendar,
  Send,
  Sparkles,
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
import { Input } from '#/components/ui/input'
import { Label } from '#/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Textarea } from '#/components/ui/textarea'
import { POLI_OPTIONS } from '#/config/poliklinik'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import { reviseReferral } from '#/services/encounter-api.service'

import type { EncounterItem } from '#/services/encounter-api.service'

const RS_OPTIONS = [
  { value: 'RS B (Fasilitas Rujukan)', label: 'RS B (Fasilitas Rujukan)' },
  { value: 'RS C (Pusat Rujukan Nasional)', label: 'RS C (Pusat Rujukan Nasional)' },
]

interface DoctorReferralReviseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  encounter: EncounterItem | null
  onSuccess: () => void
}

export function DoctorReferralReviseDialog({
  open,
  onOpenChange,
  encounter,
  onSuccess,
}: DoctorReferralReviseDialogProps) {
  const [submitting, setSubmitting] = useState(false)
  const [targetHospital, setTargetHospital] = useState('RS B (Fasilitas Rujukan)')
  const [targetPoli, setTargetPoli] = useState('POLI-PENYAKIT-DALAM')
  const [schedule, setSchedule] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  })
  const [referralReason, setReferralReason] = useState('')

  useEffect(() => {
    if (encounter) {
      setTargetHospital(
        encounter.referralTargetHospital === 'B'
          ? 'RS B (Fasilitas Rujukan)'
          : encounter.referralTargetHospital || 'RS B (Fasilitas Rujukan)',
      )
      setTargetPoli(encounter.referralTargetLocation || 'POLI-PENYAKIT-DALAM')
      setSchedule(encounter.referralSchedule || new Date().toISOString().slice(0, 10))
      setReferralReason(encounter.referralReason || '')
    }
  }, [encounter, open])

  if (!encounter) return null

  const handleSubmitRevision = async () => {
    if (!referralReason.trim()) {
      toast.error('Silakan isi alasan revisi rujukan')
      return
    }

    setSubmitting(true)
    try {
      await reviseReferral(encounter.id, {
        targetHospital,
        targetPoli,
        schedule,
        referralReason: referralReason.trim(),
        actionType: 'rujukan_eksternal',
      })

      broadcastQueueUpdate({
        type: 'REFERRAL_CREATED',
        encounterId: encounter.id,
        patientName: encounter.patientName,
      })

      toast.success(
        `Revisi rujukan pasien ${encounter.patientName} berhasil dikirimkan kembali!`,
      )
      onOpenChange(false)
      onSuccess()
    } catch {
      toast.error('Gagal mengirimkan revisi rujukan')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg bg-white p-6 shadow-2xl rounded-2xl border border-slate-200">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <Sparkles className="size-5 text-indigo-600" />
            Ubah / Pindah Rujukan Pasien
          </DialogTitle>
          <DialogDescription>
            Pasien: <strong className="text-slate-800">{encounter.patientName}</strong> (No. Antrian {encounter.queueNumber})
          </DialogDescription>
        </DialogHeader>

        {/* Reason for rejection banner */}
        {encounter.referralRejectionReason && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-xs text-rose-900 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-rose-800">
              <AlertCircle className="size-4 shrink-0 text-rose-600" />
              Alasan Penolakan dari RS Rujukan:
            </div>
            <p className="pl-5 italic font-medium leading-relaxed">
              &quot;{encounter.referralRejectionReason}&quot;
            </p>
          </div>
        )}

        <div className="space-y-4 py-2">
          <div>
            <Label className="text-sm font-semibold text-slate-800">
              Pilih RS Tujuan Baru *
            </Label>
            <Select value={targetHospital} onValueChange={setTargetHospital}>
              <SelectTrigger className="mt-1 bg-white">
                <SelectValue placeholder="Pilih Rumah Sakit" />
              </SelectTrigger>
              <SelectContent>
                {RS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label className="text-sm font-semibold text-slate-800">
                Pilih Poli Tujuan *
              </Label>
              <Select value={targetPoli} onValueChange={setTargetPoli}>
                <SelectTrigger className="mt-1 bg-white">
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
            </div>

            <div>
              <Label className="text-sm font-semibold text-slate-800">
                Jadwal Rujukan Baru *
              </Label>
              <Input
                type="date"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                className="mt-1 bg-white"
              />
            </div>
          </div>

          <div>
            <Label className="text-sm font-semibold text-slate-800">
              Alasan Revisi / Catatan Tambahan *
            </Label>
            <Textarea
              value={referralReason}
              onChange={(e) => setReferralReason(e.target.value)}
              placeholder="Tuliskan catatan revisi rujukan atau penyesuaian jadwal/poli..."
              rows={3}
              className="mt-1 bg-white text-sm"
            />
          </div>
        </div>

        <DialogFooter className="flex justify-between sm:justify-between pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleSubmitRevision}
            disabled={submitting}
            className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold gap-1.5"
          >
            <Send className="size-4" />
            {submitting ? 'Mengirim...' : 'Kirim Revisi Rujukan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

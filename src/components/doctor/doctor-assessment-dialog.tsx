import { useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CheckCircle2,
  FileSpreadsheet,
  Pill,
  Send,
  Stethoscope,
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
import { WARDS_LIST } from '#/config/ward'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import { submitAssessment } from '#/services/encounter-api.service'
import { Icd10SearchCombobox } from '#/components/doctor/icd10-search-combobox'

import type { EncounterItem } from '#/services/encounter-api.service'

type Step =
  | 'assessment'
  | 'tindakan_menu'
  | 'rujukan'
  | 'rujukan_internal'
  | 'rujukan_eksternal'
  | 'rawat_inap'
  | 'resep_obat'
  | 'penunjang'

const POLI_OPTIONS = [
  { value: 'POLI-UMUM', label: 'Poliklinik Umum' },
  { value: 'POLI-GIGI', label: 'Poliklinik Gigi' },
  { value: 'POLI-ANAK', label: 'Poliklinik Anak' },
  { value: 'POLI-PENYAKIT-DALAM', label: 'Poliklinik Penyakit Dalam' },
  { value: 'POLI-KEBIDANAN', label: 'Poliklinik Kebidanan' },
]

const RS_OPTIONS = [
  { value: 'RS B (Fasilitas Rujukan)', label: 'RS B (Fasilitas Rujukan)' },
  { value: 'RSUP Dr. Sardjito', label: 'RSUP Dr. Sardjito' },
  { value: 'RSUP Dr. Kariadi', label: 'RSUP Dr. Kariadi' },
  { value: 'RSUD Dr. Moewardi', label: 'RSUD Dr. Moewardi' },
]

type DoctorAssessmentDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  encounter: EncounterItem
  onSuccess: () => void
}

export function DoctorAssessmentDialog({
  open,
  onOpenChange,
  encounter,
  onSuccess,
}: DoctorAssessmentDialogProps) {
  const [step, setStep] = useState<Step>('assessment')
  const [submitting, setSubmitting] = useState(false)

  // Assessment fields
  const [sistole, setSistole] = useState('120')
  const [diastole, setDiastole] = useState('80')
  const [heartRate, setHeartRate] = useState('80')
  const [temperature, setTemperature] = useState('36.5')
  const [respiratoryRate, setRespiratoryRate] = useState('18')
  const [diagnosis, setDiagnosis] = useState(encounter.complaint || '')
  const [diagnosisCode, setDiagnosisCode] = useState('Z00.0')
  const [notes, setNotes] = useState('')

  // Action fields
  const [targetPoli, setTargetPoli] = useState('POLI-PENYAKIT-DALAM')
  const [targetHospital, setTargetHospital] = useState(
    'RS B (Fasilitas Rujukan)',
  )
  const [referralReason, setReferralReason] = useState('')
  const [referralSchedule, setReferralSchedule] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  })
  const [ward, setWard] = useState('VIP 1')
  const [room, setRoom] = useState('Kamar 101')
  const [prescription, setPrescription] = useState(
    'Paracetamol 500mg 3x1 tablet sesudah makan (bila demam/nyeri)\nAmoxicillin 500mg 3x1 tablet sesudah makan (habiskan)',
  )
  const [testName, setTestName] = useState(
    'Pemeriksaan Darah Lengkap (Hematologi) & Rontgen Thorax AP',
  )

  const handleContinueAssessment = () => {
    if (!diagnosis.trim()) {
      toast.error('Silakan isi diagnosis / catatan pemeriksaan terlebih dahulu')
      return
    }
    setStep('tindakan_menu')
  }

  const handleFinalSubmit = async (
    actionType:
      | 'rujukan_internal'
      | 'rujukan_eksternal'
      | 'penunjang'
      | 'rawat_inap'
      | 'resep_obat'
      | 'none',
    actionDetails?: Record<string, unknown>,
  ) => {
    setSubmitting(true)
    try {
      await submitAssessment({
        encounterId: encounter.id,
        assessment: {
          sistole: sistole ? Number(sistole) : undefined,
          diastole: diastole ? Number(diastole) : undefined,
          heartRate: heartRate ? Number(heartRate) : undefined,
          temperature: temperature ? Number(temperature) : undefined,
          respiratoryRate: respiratoryRate ? Number(respiratoryRate) : undefined,
          diagnosis,
          diagnosisCode: diagnosisCode || undefined,
          notes: notes || undefined,
        },
        actionType,
        actionDetails,
      })

      broadcastQueueUpdate({
        type: 'QUEUE_UPDATED',
        encounterId: encounter.id,
        patientName: encounter.patientName,
      })
      toast.success(
        actionType === 'rawat_inap'
          ? `Pasien ${encounter.patientName} berhasil didaftarkan ke Rawat Inap (${actionDetails?.ward}) & SATUSEHAT!`
          : `Pemeriksaan pasien ${encounter.patientName} berhasil disimpan & disinkronkan ke SATUSEHAT!`,
      )
      onSuccess()
      onOpenChange(false)
      // Reset step
      setStep('assessment')
    } catch {
      toast.error('Gagal menyimpan hasil asesmen & tindakan')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) {
          if (!next) setStep('assessment')
          onOpenChange(next)
        }
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {/* Step 1: Assesmen */}
        {step === 'assessment' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <Stethoscope className="size-6 text-teal-600" />
                Form Assesmen Dokter
              </DialogTitle>
              <DialogDescription>
                Pemeriksaan pasien: <strong className="text-slate-800">{encounter.patientName}</strong> ({encounter.locationName})
              </DialogDescription>
            </DialogHeader>

            {/* Vital Signs Grid */}
            <div className="rounded-xl border border-teal-100 bg-teal-50/40 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-teal-900">
                Tanda-Tanda Vital (Vital Signs)
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <Label className="text-xs text-slate-600">Sistole (mmHg)</Label>
                  <Input
                    type="number"
                    value={sistole}
                    onChange={(e) => setSistole(e.target.value)}
                    className="bg-white"
                    placeholder="120"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Diastole (mmHg)</Label>
                  <Input
                    type="number"
                    value={diastole}
                    onChange={(e) => setDiastole(e.target.value)}
                    className="bg-white"
                    placeholder="80"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Nadi (x/mnt)</Label>
                  <Input
                    type="number"
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    className="bg-white"
                    placeholder="80"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Suhu (°C)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    className="bg-white"
                    placeholder="36.5"
                  />
                </div>
                <div>
                  <Label className="text-xs text-slate-600">Pernapasan (x/mnt)</Label>
                  <Input
                    type="number"
                    value={respiratoryRate}
                    onChange={(e) => setRespiratoryRate(e.target.value)}
                    className="bg-white"
                    placeholder="18"
                  />
                </div>
              </div>
            </div>

            {/* Diagnosis & Clinical Notes */}
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-semibold text-slate-800 flex items-center justify-between">
                  <span>Diagnosis Utama & Kode ICD-10 *</span>
                  <span className="text-xs text-slate-500 font-normal">Ketik frasa umum / kode ICD</span>
                </Label>
                <div className="mt-1">
                  <Icd10SearchCombobox
                    value={diagnosis}
                    codeValue={diagnosisCode}
                    onChange={(diagName, code) => {
                      setDiagnosis(diagName)
                      setDiagnosisCode(code)
                    }}
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs text-slate-500">
                  Kode ICD-10 Terpilih (Otomatis / Manual)
                </Label>
                <Input
                  value={diagnosisCode}
                  onChange={(e) => setDiagnosisCode(e.target.value)}
                  placeholder="Misal: K02.9, J00, I10"
                  className="mt-1 font-mono uppercase bg-slate-50 font-semibold"
                />
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Catatan Dokter / Anamnesis Lanjutan
                </Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan hasil pemeriksaan fisik, keluhan tambahan, dan anjuran dokter..."
                  rows={3}
                  className="mt-1"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                Batal
              </Button>
              <Button
                className="bg-teal-700 text-white hover:bg-teal-800"
                onClick={handleContinueAssessment}
                disabled={submitting}
              >
                Continue <ArrowRight className="ml-1 size-4" />
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step 2: Tindakan Menu */}
        {step === 'tindakan_menu' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-slate-900">
                Tindakan Medis Pasien
              </DialogTitle>
              <DialogDescription>
                Pilih tindakan lanjutan untuk pasien <strong className="text-slate-800">{encounter.patientName}</strong>
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-4 py-2">
              <button
                type="button"
                onClick={() => setStep('rujukan')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-slate-800 transition hover:border-teal-500 hover:bg-teal-50/50 hover:shadow-sm"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <Send className="size-6" />
                </div>
                <span className="text-base font-bold">Rujukan</span>
              </button>

              <button
                type="button"
                onClick={() => setStep('penunjang')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-slate-800 transition hover:border-indigo-500 hover:bg-indigo-50/50 hover:shadow-sm"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <FileSpreadsheet className="size-6" />
                </div>
                <span className="text-base font-bold">Penunjang</span>
              </button>

              <button
                type="button"
                onClick={() => setStep('rawat_inap')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-slate-800 transition hover:border-amber-500 hover:bg-amber-50/50 hover:shadow-sm"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <BedDouble className="size-6" />
                </div>
                <span className="text-base font-bold">Rawat Inap</span>
              </button>

              <button
                type="button"
                onClick={() => setStep('resep_obat')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-slate-800 transition hover:border-emerald-500 hover:bg-emerald-50/50 hover:shadow-sm"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Pill className="size-6" />
                </div>
                <span className="text-base font-bold">Resep Obat</span>
              </button>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                variant="outline"
                onClick={() => setStep('assessment')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleFinalSubmit('none')}
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Selesai Tanpa Tindakan Lanjut'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step: Rujukan Menu */}
        {step === 'rujukan' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-slate-900">
                Pilih Jenis Rujukan
              </DialogTitle>
              <DialogDescription>
                Tentukan apakah pasien dirujuk ke faskes lain (Eksternal) atau poli lain (Internal)
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-4 py-4">
              <button
                type="button"
                onClick={() => setStep('rujukan_eksternal')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-slate-800 transition hover:border-teal-500 hover:bg-teal-50/50 hover:shadow-sm"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <Send className="size-6" />
                </div>
                <span className="text-base font-bold">Eksternal</span>
                <span className="text-xs text-slate-500">Rujuk ke RS Luar</span>
              </button>

              <button
                type="button"
                onClick={() => setStep('rujukan_internal')}
                className="flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-6 text-slate-800 transition hover:border-cyan-500 hover:bg-cyan-50/50 hover:shadow-sm"
              >
                <div className="flex size-12 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700">
                  <Activity className="size-6" />
                </div>
                <span className="text-base font-bold">Internal</span>
                <span className="text-xs text-slate-500">Konsul antar Poli RS</span>
              </button>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setStep('tindakan_menu')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step: Rujukan Internal */}
        {step === 'rujukan_internal' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-slate-900">
                Rujukan Internal (Antar Poli RS)
              </DialogTitle>
              <DialogDescription>
                Pilih poliklinik tujuan dan isi alasan perpindahan pasien
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Pilih Poli Tujuan *
                </Label>
                <Select value={targetPoli} onValueChange={setTargetPoli}>
                  <SelectTrigger className="mt-1 bg-white">
                    <SelectValue placeholder="Pilih Poliklinik" />
                  </SelectTrigger>
                  <SelectContent>
                    {POLI_OPTIONS.filter((opt) => opt.value !== encounter.locationIdentifier).map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Alasan Kenapa Dipindah *
                </Label>
                <Textarea
                  value={referralReason}
                  onChange={(e) => setReferralReason(e.target.value)}
                  placeholder="Tuliskan alasan kenapa pasien dirujuk ke poli ini (misal: perlu evaluasi spesialis penyakit dalam terkait diabetes)..."
                  rows={3}
                  className="mt-1 bg-white text-sm"
                />
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                variant="outline"
                onClick={() => setStep('rujukan')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                className="bg-teal-700 text-white hover:bg-teal-800"
                onClick={() => {
                  if (!referralReason.trim()) {
                    toast.error('Silakan isi alasan perpindahan poli terlebih dahulu')
                    return
                  }
                  handleFinalSubmit('rujukan_internal', {
                    targetPoli,
                    referralReason: referralReason.trim(),
                  })
                }}
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Selesai'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step: Rujukan Eksternal */}
        {step === 'rujukan_eksternal' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-slate-900">
                Rujukan Eksternal (Antar Faskes / RS)
              </DialogTitle>
              <DialogDescription>
                Pilih rumah sakit tujuan, poliklinik, jadwal, dan alasan rujukan
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Pilih RS Tujuan *
                </Label>
                <Select
                  value={targetHospital}
                  onValueChange={setTargetHospital}
                >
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
                    Jadwal Rujukan *
                  </Label>
                  <Input
                    type="date"
                    value={referralSchedule}
                    onChange={(e) => setReferralSchedule(e.target.value)}
                    className="mt-1 bg-white"
                  />
                </div>
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Alasan Rujukan *
                </Label>
                <Textarea
                  value={referralReason}
                  onChange={(e) => setReferralReason(e.target.value)}
                  placeholder="Tuliskan indikasi dan alasan rujukan eksternal ke faskes tujuan..."
                  rows={3}
                  className="mt-1 bg-white text-sm"
                />
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                variant="outline"
                onClick={() => setStep('rujukan')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                className="bg-teal-700 text-white hover:bg-teal-800"
                onClick={() => {
                  if (!referralReason.trim()) {
                    toast.error('Silakan isi alasan rujukan eksternal terlebih dahulu')
                    return
                  }
                  handleFinalSubmit('rujukan_eksternal', {
                    targetHospital,
                    targetPoli,
                    schedule: referralSchedule,
                    referralReason: referralReason.trim(),
                  })
                }}
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Selesai'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step: Rawat Inap */}
        {step === 'rawat_inap' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <BedDouble className="size-6 text-amber-600" />
                Pendaftaran Rawat Inap (Ranap)
              </DialogTitle>
              <DialogDescription>
                Pasien akan langsung dipindahkan ke daftar rawat inap perawat di bangsal yang dipilih
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Pilih Bangsal / Kamar *
                </Label>
                <Select value={ward} onValueChange={setWard}>
                  <SelectTrigger className="mt-1 bg-white">
                    <SelectValue placeholder="Pilih Bangsal" />
                  </SelectTrigger>
                  <SelectContent>
                    {WARDS_LIST.map((w) => (
                      <SelectItem key={w.id} value={w.id}>
                        {w.name} ({w.class})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Nomor Kamar / Bed
                </Label>
                <Input
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Misal: Kamar VIP 01 / Bed A"
                  className="mt-1"
                />
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                variant="outline"
                onClick={() => setStep('tindakan_menu')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                className="bg-amber-600 text-white hover:bg-amber-700"
                onClick={() =>
                  handleFinalSubmit('rawat_inap', {
                    ward,
                    room,
                  })
                }
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Selesai & Masuk Ranap'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step: Resep Obat */}
        {step === 'resep_obat' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <Pill className="size-6 text-emerald-600" />
                Resep Obat Pasien
              </DialogTitle>
              <DialogDescription>
                Tuliskan daftar obat, dosis, dan aturan pakai (tersinkronisasi ke SATUSEHAT MedicationRequest)
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Daftar Resep Obat *
                </Label>
                <Textarea
                  value={prescription}
                  onChange={(e) => setPrescription(e.target.value)}
                  placeholder="Nama obat, dosis, dan aturan pakai..."
                  rows={5}
                  className="mt-1 font-mono text-sm"
                />
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                variant="outline"
                onClick={() => setStep('tindakan_menu')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                className="bg-emerald-700 text-white hover:bg-emerald-800"
                onClick={() =>
                  handleFinalSubmit('resep_obat', {
                    prescription,
                  })
                }
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Selesai'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* Step: Penunjang */}
        {step === 'penunjang' && (
          <div className="space-y-5">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl font-bold text-slate-900">
                <FileSpreadsheet className="size-6 text-indigo-600" />
                Pemeriksaan Penunjang
              </DialogTitle>
              <DialogDescription>
                Permintaan pemeriksaan laboratorium, radiologi, atau penunjang medis lainnya
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div>
                <Label className="text-sm font-semibold text-slate-800">
                  Jenis Pemeriksaan Penunjang *
                </Label>
                <Textarea
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                  placeholder="Misal: Darah Lengkap, Foto Thorax AP/Lat, USG Abdomen..."
                  rows={3}
                  className="mt-1"
                />
              </div>
            </div>

            <DialogFooter className="flex justify-between sm:justify-between">
              <Button
                variant="outline"
                onClick={() => setStep('tindakan_menu')}
                disabled={submitting}
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                className="bg-indigo-700 text-white hover:bg-indigo-800"
                onClick={() =>
                  handleFinalSubmit('penunjang', {
                    testName,
                  })
                }
                disabled={submitting}
              >
                {submitting ? 'Menyimpan...' : 'Selesai'}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

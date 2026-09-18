import { useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  Calendar,
  CheckCircle2,
  FileText,
  Search,
  Stethoscope,
  User,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import axios from 'axios'

import { Badge } from '#/components/ui/badge'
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
import { createPoliQueue } from '#/services/encounter-api.service'
import { fetchPatients } from '#/services/patient-api.service'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import {
  closePoliQueueRegistration,
  openPatientRegistration,
} from '#/store/app-slice'
import type { AppDispatch, RootState } from '#/store/store'
import type { PatientListItem } from '#/services/patient-api.service'
import type { PoliklinikInfo } from '#/config/poliklinik'

function getNowDateTimeLocal() {
  const now = new Date()
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset())
  return now.toISOString().slice(0, 16)
}

export function PoliQueueDialog({ onSuccess }: { onSuccess?: () => void }) {
  const dispatch = useDispatch<AppDispatch>()
  const isOpen = useSelector(
    (state: RootState) => state.app.poliQueueRegistration?.isOpen ?? false,
  )

  const [patientsList, setPatientsList] = useState<PatientListItem[]>([])
  const [locations, setLocations] = useState<PoliklinikInfo[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedPatient, setSelectedPatient] = useState<PatientListItem | null>(
    null,
  )
  const [selectedLocationIdentifier, setSelectedLocationIdentifier] =
    useState<string>('POLI-UMUM')
  const [complaint, setComplaint] = useState('')
  const [examinationTime, setExaminationTime] = useState(getNowDateTimeLocal())
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const loadData = async () => {
    setLoading(true)
    try {
      const [patientsRes, locationsRes] = await Promise.all([
        fetchPatients(),
        axios.get<{ data: PoliklinikInfo[] }>('/api/locations'),
      ])
      setPatientsList(patientsRes.data)
      setLocations(locationsRes.data.data)
    } catch {
      toast.error('Gagal memuat data pasien atau poliklinik')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      loadData()
      setSearchQuery('')
      setSelectedPatient(null)
      setSelectedLocationIdentifier('POLI-UMUM')
      setComplaint('')
      setExaminationTime(getNowDateTimeLocal())
    }
  }, [isOpen])

  // Filter patients by NIK or Name
  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return patientsList.slice(0, 5)
    const query = searchQuery.toLowerCase().trim()
    return patientsList.filter(
      (p) =>
        p.nameText.toLowerCase().includes(query) ||
        (p.nik && p.nik.toLowerCase().includes(query)),
    )
  }, [patientsList, searchQuery])

  const handleSelectPatient = (patient: PatientListItem) => {
    setSelectedPatient(patient)
    setSearchQuery('')
  }

  const handleClearSelectedPatient = () => {
    setSelectedPatient(null)
  }

  const handleOpenNewPatientRegistration = () => {
    dispatch(closePoliQueueRegistration())
    dispatch(openPatientRegistration())
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPatient) {
      toast.error('Pilih pasien terlebih dahulu melalui pencarian NIK/Nama')
      return
    }

    if (!selectedLocationIdentifier) {
      toast.error('Pilih poliklinik tujuan')
      return
    }

    setSubmitting(true)
    try {
      const result = await createPoliQueue({
        patientId: selectedPatient.id,
        locationIdentifier: selectedLocationIdentifier,
        complaint: complaint.trim() || undefined,
        examinationTime: examinationTime ? new Date(examinationTime).toISOString() : undefined,
      })

      const locName =
        locations.find((l) => l.identifier === selectedLocationIdentifier)
          ?.name ?? 'Poliklinik'

      toast.success(
        `Antrian ${result.queueNumber} berhasil didaftarkan ke ${locName}${
          result.satusehatId ? ' (Tersinkron ke SATUSEHAT)' : ''
        }`,
      )
      broadcastQueueUpdate()
      dispatch(closePoliQueueRegistration())
      onSuccess?.()
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Gagal mendaftarkan antrian poli',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) dispatch(closePoliQueueRegistration())
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl text-slate-900">
            <Stethoscope className="size-5 text-cyan-700" />
            Daftar Antrian Poliklinik
          </DialogTitle>
          <DialogDescription>
            Cari data pasien berdasarkan NIK atau Nama, pilih poliklinik tujuan,
            dan isi keluhan kunjungan.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 pt-2">
          {/* 1. Pencarian & Pemilihan Pasien */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-slate-900">
              Data Pasien <span className="text-red-500">*</span>
            </Label>

            {selectedPatient ? (
              /* Pasien Terpilih Card dengan Opsi Batal */
              <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/60 p-4 transition-all">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 items-center justify-center rounded-lg bg-teal-600 text-white">
                    <UserCheck className="size-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900">
                        {selectedPatient.nameText}
                      </p>
                      {selectedPatient.satusehatId ? (
                        <Badge className="border-teal-300 bg-teal-100 text-teal-800 text-[10px]">
                          SATUSEHAT
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-slate-500">
                          Lokal
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      NIK: <span className="font-mono font-medium text-slate-800">{selectedPatient.nik ?? '-'}</span>
                      {selectedPatient.gender ? ` • ${selectedPatient.gender === 'male' ? 'Laki-laki' : 'Perempuan'}` : ''}
                      {selectedPatient.birthDate ? ` • Lahir: ${selectedPatient.birthDate}` : ''}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClearSelectedPatient}
                  className="h-8 gap-1 border-slate-300 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                  title="Batalkan pilihan pasien"
                >
                  <X className="size-3.5" />
                  Ganti Pasien
                </Button>
              </div>
            ) : (
              /* Input Pencarian NIK / Nama */
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="text"
                    placeholder="Cari berdasarkan NIK atau Nama Pasien..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                    autoFocus
                  />
                </div>

                {/* List Hasil Pencarian Pasien */}
                <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 shadow-xs">
                  {loading ? (
                    <div className="p-3 text-center text-xs text-slate-500">
                      Memuat daftar pasien...
                    </div>
                  ) : filteredPatients.length > 0 ? (
                    filteredPatients.map((patient) => (
                      <button
                        key={patient.id}
                        type="button"
                        onClick={() => handleSelectPatient(patient)}
                        className="flex w-full items-center justify-between p-3 text-left transition-colors hover:bg-cyan-50/70 focus-visible:bg-cyan-50 focus-visible:outline-none"
                      >
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-slate-900">
                            {patient.nameText}
                          </p>
                          <p className="text-xs text-slate-500">
                            NIK: <span className="font-mono">{patient.nik ?? 'Tidak ada NIK'}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {patient.satusehatId && (
                            <Badge className="border-teal-200 bg-teal-50 text-teal-700 text-[10px]">
                              SATUSEHAT
                            </Badge>
                          )}
                          <span className="text-xs font-semibold text-cyan-700">
                            Pilih &rarr;
                          </span>
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="p-4 text-center space-y-2">
                      <p className="text-xs text-slate-500">
                        Pasien tidak ditemukan dengan kata kunci tersebut.
                      </p>
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        onClick={handleOpenNewPatientRegistration}
                        className="h-auto p-0 text-xs font-semibold text-teal-700"
                      >
                        <UserPlus className="mr-1 size-3.5" />
                        Daftarkan Pasien Baru
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. Field Pilih Poliklinik */}
          <div className="space-y-2">
            <Label htmlFor="poli-select" className="text-sm font-semibold text-slate-900">
              Pilih Poliklinik Tujuan <span className="text-red-500">*</span>
            </Label>
            <Select
              value={selectedLocationIdentifier}
              onValueChange={setSelectedLocationIdentifier}
            >
              <SelectTrigger id="poli-select" className="w-full">
                <SelectValue placeholder="Pilih Poliklinik" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((loc) => (
                  <SelectItem key={loc.identifier} value={loc.identifier}>
                    {loc.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 3. Field Waktu Periksa */}
          <div className="space-y-2">
            <Label htmlFor="exam-time" className="text-sm font-semibold text-slate-900">
              Waktu Periksa
            </Label>
            <div className="relative">
              <Calendar className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <Input
                id="exam-time"
                type="datetime-local"
                value={examinationTime}
                onChange={(e) => setExaminationTime(e.target.value)}
                className="pl-10"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              Default waktu saat ini atau pilih jadwal kedatangan pasien.
            </p>
          </div>

          {/* 4. Field Keluhan */}
          <div className="space-y-2">
            <Label htmlFor="complaint-text" className="text-sm font-semibold text-slate-900">
              Keluhan / Alasan Kunjungan
            </Label>
            <div className="relative">
              <Textarea
                id="complaint-text"
                placeholder="Contoh: Demam sejak 3 hari, sakit kepala, nyeri tenggorokan..."
                value={complaint}
                onChange={(e) => setComplaint(e.target.value)}
                rows={3}
                className="resize-none"
              />
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => dispatch(closePoliQueueRegistration())}
              disabled={submitting}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="bg-cyan-700 text-white hover:bg-cyan-800"
              disabled={submitting || !selectedPatient}
            >
              {submitting ? 'Mendaftarkan Antrian...' : 'Daftarkan Antrian'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

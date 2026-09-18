import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Building2, Check, Loader2, Stethoscope, UserCheck } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Checkbox } from '#/components/ui/checkbox'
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
import {
  createFacilityApi,
  fetchHospitalDoctors,
  type DoctorUser,
} from '#/services/facility-api.service'

interface DialogAddPoliProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function DialogAddPoli({
  open,
  onOpenChange,
  onSuccess,
}: DialogAddPoliProps) {
  const [step, setStep] = useState<1 | 2>(1)
  const [loading, setLoading] = useState(false)
  const [doctors, setDoctors] = useState<DoctorUser[]>([])
  const [loadingDoctors, setLoadingDoctors] = useState(false)

  // Step 1 Form Fields
  const [name, setName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [physicalType, setPhysicalType] = useState('ro')
  const [description, setDescription] = useState('')

  // Step 2 Form Fields
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<string[]>([])

  useEffect(() => {
    if (open) {
      setStep(1)
      setName('')
      setIdentifier('')
      setPhysicalType('ro')
      setDescription('')
      setSelectedDoctorIds([])

      // Load doctors
      setLoadingDoctors(true)
      fetchHospitalDoctors()
        .then((docs) => setDoctors(docs))
        .catch(() => toast.error('Gagal memuat daftar dokter RS'))
        .finally(() => setLoadingDoctors(false))
    }
  }, [open])

  // Auto-generate identifier from name if user types
  const handleNameChange = (val: string) => {
    setName(val)
    if (!identifier || identifier.startsWith('POLI-') || identifier.startsWith('FAS-')) {
      const clean = val
        .toUpperCase()
        .replace(/POLIKLINIK\s*/i, '')
        .replace(/POLI\s*/i, '')
        .replace(/[^A-Z0-9]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
      setIdentifier(clean ? `POLI-${clean}` : '')
    }
  }

  const handleNextStep = () => {
    if (!name.trim()) {
      toast.error('Silakan isi Nama Fasilitas / Poliklinik')
      return
    }
    if (!identifier.trim()) {
      toast.error('Silakan isi Kode / Identifier Fasilitas')
      return
    }
    setStep(2)
  }

  const handleToggleDoctor = (docId: string) => {
    setSelectedDoctorIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    )
  }

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const created = await createFacilityApi({
        name: name.trim(),
        identifier: identifier.trim().toUpperCase(),
        physicalType,
        description: description.trim() || undefined,
        doctorIds: selectedDoctorIds,
      })

      toast.success(
        `Fasilitas ${created.name} (${created.identifier}) berhasil ditambahkan & tercatat ke SATUSEHAT!`,
      )
      onSuccess()
      onOpenChange(false)
    } catch {
      toast.error('Gagal menambahkan fasilitas ke SATUSEHAT / Database')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
        {/* Step Indicator Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-9 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
              <Building2 className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900">
                Tambah Fasilitas / Poliklinik
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Tersinkronisasi otomatis dengan SATUSEHAT Location
              </DialogDescription>
            </div>
          </div>
          <Badge
            variant="outline"
            className="border-teal-300 bg-teal-50 font-bold text-teal-800"
          >
            Langkah {step} dari 2
          </Badge>
        </div>

        {/* STEP 1: Detail Fasilitas Sesuai SATUSEHAT - Matching Sketch */}
        {step === 1 && (
          <div className="space-y-4 py-2">
            <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-3 text-xs text-teal-900">
              <strong>STEP 1: FIELD Detail Fasilitas Sesuai SATUSEHAT</strong>
              <p className="mt-0.5 text-slate-600">
                Lengkapi nama unit pelayanan dan identifier yang akan didaftarkan ke FHIR Location SATUSEHAT.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Nama Fasilitas / Poliklinik *
                </Label>
                <Input
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Contoh: Poliklinik Mata, Poliklinik Jantung..."
                  className="mt-1 bg-white font-medium text-slate-900"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-bold text-slate-700">
                    Identifier / Kode Poli *
                  </Label>
                  <Input
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value.toUpperCase())}
                    placeholder="Contoh: POLI-MATA"
                    className="mt-1 bg-white font-mono text-sm font-semibold uppercase text-slate-900"
                  />
                </div>

                <div>
                  <Label className="text-xs font-bold text-slate-700">
                    Tipe Fisik (Physical Type) *
                  </Label>
                  <Select value={physicalType} onValueChange={setPhysicalType}>
                    <SelectTrigger className="mt-1 bg-white">
                      <SelectValue placeholder="Pilih Tipe" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ro">Ruangan (Room / ro)</SelectItem>
                      <SelectItem value="bu">Gedung (Building / bu)</SelectItem>
                      <SelectItem value="wi">Sayap Gedung (Wing / wi)</SelectItem>
                      <SelectItem value="lvl">Lantai (Level / lvl)</SelectItem>
                      <SelectItem value="co">Koridor (Corridor / co)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">
                  Deskripsi / Keterangan Fasilitas
                </Label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Keterangan layanan poliklinik atau fasilitas..."
                  rows={2}
                  className="mt-1 bg-white text-xs"
                />
              </div>
            </div>

            <DialogFooter className="mt-4 flex justify-between sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="rounded-xl border-slate-200"
              >
                Batal
              </Button>
              <Button
                type="button"
                onClick={handleNextStep}
                className="rounded-xl bg-teal-700 font-bold text-white hover:bg-teal-800"
              >
                Next <ArrowRight className="ml-1 size-4" />
              </Button>
            </DialogFooter>
          </div>
        )}

        {/* STEP 2: Memilih Dokter yang ada pada RS - Matching Sketch */}
        {step === 2 && (
          <div className="space-y-4 py-2">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-indigo-900">
              <strong>STEP 2: Memilih Dokter yang ada pada RS</strong>
              <p className="mt-0.5 text-slate-600">
                Pilih dokter yang bertugas di <strong>{name}</strong> ({identifier}).
              </p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-slate-700">
                Daftar Dokter Tersedia di Rumah Sakit:
              </Label>

              {loadingDoctors ? (
                <div className="flex h-36 items-center justify-center">
                  <Loader2 className="size-6 animate-spin text-teal-700" />
                </div>
              ) : doctors.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Belum ada dokter terdaftar di akun Rumah Sakit ini.
                </div>
              ) : (
                <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-2">
                  {doctors.map((doc) => {
                    const isSelected = selectedDoctorIds.includes(doc.id)
                    return (
                      <div
                        key={doc.id}
                        onClick={() => handleToggleDoctor(doc.id)}
                        className={`flex cursor-pointer items-center justify-between rounded-lg p-2.5 transition ${
                          isSelected
                            ? 'border border-teal-300 bg-teal-50/70'
                            : 'border border-slate-100 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox
                            checked={isSelected}
                            onCheckedChange={() => handleToggleDoctor(doc.id)}
                          />
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {doc.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {doc.email}
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <Badge className="bg-teal-700 text-[10px] text-white">
                            <Check className="mr-1 size-3" /> Ditugaskan
                          </Badge>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <DialogFooter className="mt-4 flex justify-between sm:justify-between">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(1)}
                disabled={loading}
                className="rounded-xl border-slate-200"
              >
                <ArrowLeft className="mr-1 size-4" /> Kembali
              </Button>
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={loading}
                className="rounded-xl bg-teal-700 font-bold text-white hover:bg-teal-800"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Menyimpan ke SATUSEHAT...
                  </>
                ) : (
                  'Submit'
                )}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

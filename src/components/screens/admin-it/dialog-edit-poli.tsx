import { useEffect, useState } from 'react'
import { Building2, Check, Loader2 } from 'lucide-react'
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
  fetchHospitalDoctors,
  updateFacilityApi,
  type DoctorUser,
  type FacilityItem,
} from '#/services/facility-api.service'

interface DialogEditPoliProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  facility: FacilityItem | null
  onSuccess: () => void
}

export function DialogEditPoli({
  open,
  onOpenChange,
  facility,
  onSuccess,
}: DialogEditPoliProps) {
  const [loading, setLoading] = useState(false)
  const [doctors, setDoctors] = useState<DoctorUser[]>([])
  const [loadingDoctors, setLoadingDoctors] = useState(false)

  const [name, setName] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [physicalType, setPhysicalType] = useState('ro')
  const [status, setStatus] = useState<'active' | 'suspended' | 'inactive'>('active')
  const [description, setDescription] = useState('')
  const [selectedDoctorIds, setSelectedDoctorIds] = useState<string[]>([])

  useEffect(() => {
    if (open && facility) {
      setName(facility.name)
      setIdentifier(facility.identifier)
      setPhysicalType(facility.physicalType || 'ro')
      setStatus(facility.status || 'active')
      setDescription(facility.description || '')
      setSelectedDoctorIds(facility.doctorIds || [])

      setLoadingDoctors(true)
      fetchHospitalDoctors()
        .then((docs) => setDoctors(docs))
        .catch(() => toast.error('Gagal memuat daftar dokter RS'))
        .finally(() => setLoadingDoctors(false))
    }
  }, [open, facility])

  const handleToggleDoctor = (docId: string) => {
    setSelectedDoctorIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId],
    )
  }

  const handleSubmit = async () => {
    if (!facility) return
    if (!name.trim()) {
      toast.error('Silakan isi Nama Fasilitas')
      return
    }
    if (!identifier.trim()) {
      toast.error('Silakan isi Kode / Identifier Fasilitas')
      return
    }

    setLoading(true)
    try {
      await updateFacilityApi({
        id: facility.id,
        name: name.trim(),
        identifier: identifier.trim().toUpperCase(),
        physicalType,
        status,
        description: description.trim() || undefined,
        doctorIds: selectedDoctorIds,
      })

      toast.success(
        `Fasilitas ${name} berhasil diperbarui & disinkronkan ke SATUSEHAT!`,
      )
      onSuccess()
      onOpenChange(false)
    } catch {
      toast.error('Gagal memperbarui data fasilitas')
    } finally {
      setLoading(false)
    }
  }

  if (!facility) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
        <DialogHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-teal-100 text-teal-800">
              <Building2 className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900">
                Edit Fasilitas / Poliklinik
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                ID SATUSEHAT: {facility.satusehatLocationId || 'Belum tersinkron'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label className="text-xs font-bold text-slate-700">
              Nama Fasilitas / Poliklinik *
            </Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 bg-white font-medium text-slate-900"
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
                className="mt-1 bg-white font-mono text-sm font-semibold uppercase text-slate-900"
              />
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-700">
                Status Fasilitas *
              </Label>
              <Select
                value={status}
                onValueChange={(val: 'active' | 'suspended' | 'inactive') =>
                  setStatus(val)
                }
              >
                <SelectTrigger className="mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Aktif (Active)</SelectItem>
                  <SelectItem value="suspended">Ditangguhkan (Suspended)</SelectItem>
                  <SelectItem value="inactive">Nonaktif (Inactive)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label className="text-xs font-bold text-slate-700">
              Deskripsi / Keterangan
            </Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="mt-1 bg-white text-xs"
            />
          </div>

          <div>
            <Label className="text-xs font-bold text-slate-700">
              Dokter Bertugas di Fasilitas Ini:
            </Label>
            {loadingDoctors ? (
              <div className="flex h-24 items-center justify-center">
                <Loader2 className="size-5 animate-spin text-teal-700" />
              </div>
            ) : (
              <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2">
                {doctors.map((doc) => {
                  const isSelected = selectedDoctorIds.includes(doc.id)
                  return (
                    <div
                      key={doc.id}
                      onClick={() => handleToggleDoctor(doc.id)}
                      className={`flex cursor-pointer items-center justify-between rounded-lg p-2 transition ${
                        isSelected
                          ? 'border border-teal-300 bg-teal-50/70'
                          : 'border border-slate-100 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => handleToggleDoctor(doc.id)}
                        />
                        <div>
                          <div className="text-xs font-bold text-slate-900">
                            {doc.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {doc.email}
                          </div>
                        </div>
                      </div>
                      {isSelected && (
                        <Badge className="bg-teal-700 text-[10px] text-white">
                          <Check className="mr-1 size-3" /> Bertugas
                        </Badge>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="mt-2 flex justify-between sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            className="rounded-xl border-slate-200"
          >
            Batal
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
                Menyimpan...
              </>
            ) : (
              'Simpan Perubahan'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

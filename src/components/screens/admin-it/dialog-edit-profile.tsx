import { useEffect, useState } from 'react'
import { Building2, Hospital, Loader2 } from 'lucide-react'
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
import { Textarea } from '#/components/ui/textarea'
import {
  updateHospitalProfileApi,
  type HospitalProfileItem,
} from '#/services/facility-api.service'

interface DialogEditProfileProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  profile: HospitalProfileItem | null
  onSuccess: () => void
}

export function DialogEditProfile({
  open,
  onOpenChange,
  profile,
  onSuccess,
}: DialogEditProfileProps) {
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')

  useEffect(() => {
    if (open && profile) {
      setName(profile.name)
      setPhone(profile.phone || '')
      setEmail(profile.email || '')
      setAddress(profile.address || '')
      setCity(profile.city || '')
      setPostalCode(profile.postalCode || '')
    }
  }, [open, profile])

  const handleSubmit = async () => {
    if (!profile) return
    if (!name.trim()) {
      toast.error('Silakan isi Nama Rumah Sakit')
      return
    }

    setLoading(true)
    try {
      await updateHospitalProfileApi({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
      })

      toast.success(
        'Profil Rumah Sakit berhasil diperbarui & disinkronkan ke SATUSEHAT Organization!',
      )
      onSuccess()
      onOpenChange(false)
    } catch {
      toast.error('Gagal memperbarui profil rumah sakit')
    } finally {
      setLoading(false)
    }
  }

  if (!profile) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
        <DialogHeader className="border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-800">
              <Hospital className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900">
                Edit Profil Rumah Sakit
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                ID Organisasi SATUSEHAT: {profile.satusehatOrgId}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-3.5 py-2">
          <div>
            <Label className="text-xs font-bold text-slate-700">
              Nama Rumah Sakit / Faskes *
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
                Nomor Telepon
              </Label>
              <Input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+62..."
                className="mt-1 bg-white text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">
                Email Rumah Sakit
              </Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@rs.local"
                className="mt-1 bg-white text-sm"
              />
            </div>
          </div>

          <div>
            <Label className="text-xs font-bold text-slate-700">
              Alamat Lengkap
            </Label>
            <Textarea
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Alamat jalan, nomor..."
              rows={2}
              className="mt-1 bg-white text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold text-slate-700">
                Kota / Kabupaten
              </Label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Contoh: Jakarta Pusat"
                className="mt-1 bg-white text-sm"
              />
            </div>
            <div>
              <Label className="text-xs font-bold text-slate-700">
                Kode Pos
              </Label>
              <Input
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                placeholder="10110"
                className="mt-1 bg-white text-sm"
              />
            </div>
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
            className="rounded-xl bg-indigo-700 font-bold text-white hover:bg-indigo-800"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Menyimpan ke SATUSEHAT...
              </>
            ) : (
              'Simpan Profil'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

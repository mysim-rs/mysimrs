import { useState } from 'react'
import {
  Building2,
  CheckCircle2,
  Edit2,
  Globe,
  Hospital,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { DialogEditProfile } from './dialog-edit-profile'
import { type HospitalProfileItem } from '#/services/facility-api.service'

interface ItHospitalProfileProps {
  profile: HospitalProfileItem | null
  loading: boolean
  onRefresh: () => void
}

export function ItHospitalProfile({
  profile,
  loading,
  onRefresh,
}: ItHospitalProfileProps) {
  const [editDialogOpen, setEditDialogOpen] = useState(false)

  return (
    <div className="space-y-6">
      {/* Top Header matching sketch fasilitas-rs.png: "Profil Rumah Sakit" & [Edit Profil] */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800 ring-4 ring-indigo-50">
            <Hospital className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Profil Rumah Sakit
            </h1>
            <p className="text-xs text-slate-500">
              Informasi identitas fasilitas kesehatan terdaftar di Kementerian Kesehatan SATUSEHAT
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 gap-1.5 text-xs font-semibold"
          >
            <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {/* Button "Edit Profil" matching sketch fasilitas-rs.png */}
          <Button
            onClick={() => setEditDialogOpen(true)}
            className="rounded-2xl bg-indigo-700 px-5 py-2.5 font-bold text-white shadow-sm hover:bg-indigo-800 gap-2"
          >
            <Edit2 className="size-4" />
            Edit Profil
          </Button>
        </div>
      </div>

      {/* Main Card: "Profil RS" matching sketch fasilitas-rs.png */}
      <Card className="rounded-3xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b border-slate-100 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900">
                Profil RS
              </CardTitle>
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="size-3.5" />
                Terverifikasi SATUSEHAT
              </div>
            </div>
            <Badge className="bg-indigo-50 text-indigo-800 border-indigo-200 font-bold">
              Organisasi {profile?.satusehatOrganization || 'A'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          {loading && !profile ? (
            <div className="flex min-h-64 items-center justify-center">
              <p className="text-sm text-slate-500">Memuat profil RS...</p>
            </div>
          ) : !profile ? (
            <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
              <Hospital className="size-12 text-slate-300" />
              <p className="font-bold text-slate-700 text-lg">
                Profil RS Belum Dimuat
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Highlight Hero Card */}
              <div className="rounded-2xl border border-indigo-100 bg-linear-to-br from-indigo-50/70 via-white to-slate-50 p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-800">
                      Nama Resmi Fasilitas Kesehatan
                    </span>
                    <h2 className="text-2xl font-black text-slate-950 mt-1">
                      {profile.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                      <MapPin className="size-3.5 text-slate-400" />
                      {profile.address || 'Alamat RS belum diisi'} • {profile.city || 'Jakarta'} {profile.postalCode ? `(${profile.postalCode})` : ''}
                    </p>
                  </div>
                  <Badge className="bg-emerald-600 text-white font-bold px-3 py-1.5 text-xs self-start sm:self-center">
                    <CheckCircle2 className="mr-1 size-3.5" /> Status: Aktif
                  </Badge>
                </div>
              </div>

              {/* Information Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* ID Organisasi SATUSEHAT */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Globe className="size-4 text-indigo-600" />
                    ID Organisasi SATUSEHAT (FHIR Organization ID)
                  </div>
                  <div className="font-mono text-base font-extrabold text-indigo-950 bg-indigo-50/80 p-3 rounded-xl border border-indigo-200 select-all">
                    {profile.satusehatOrgId}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    ID unik faskes yang diterbitkan oleh Kementerian Kesehatan RI untuk integrasi satu data kesehatan.
                  </p>
                </div>

                {/* Kontak & Komunikasi */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Phone className="size-4 text-teal-600" />
                    Kontak & Komunikasi Resmi
                  </div>
                  <div className="space-y-2 text-sm font-semibold text-slate-800">
                    <div className="flex items-center gap-2">
                      <Phone className="size-4 text-slate-400" />
                      <span>{profile.phone || '+62 (Belum diisi)'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail className="size-4 text-slate-400" />
                      <span>{profile.email || 'admin@rs.local'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Metadata */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500 gap-2">
                <span>
                  Terakhir Diperbarui: <strong>{new Date(profile.updatedAt).toLocaleString('id-ID')}</strong>
                </span>
                <span>
                  Sinkronisasi SATUSEHAT:{' '}
                  <strong className="text-emerald-700">
                    {profile.satusehatLastSyncedAt
                      ? new Date(profile.satusehatLastSyncedAt).toLocaleString('id-ID')
                      : 'Otomatis'}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Profile Dialog */}
      <DialogEditProfile
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        profile={profile}
        onSuccess={onRefresh}
      />
    </div>
  )
}

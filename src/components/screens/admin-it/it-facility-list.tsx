import { useState } from 'react'
import {
  Activity,
  Building2,
  CheckCircle2,
  Edit2,
  Eye,
  Layers,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import { ConfirmDialog } from './dialog-confirm'
import { DialogAddPoli } from './dialog-add-poli'
import { DialogEditPoli } from './dialog-edit-poli'
import {
  deleteFacilityApi,
  type FacilityItem,
} from '#/services/facility-api.service'

interface ItFacilityListProps {
  facilities: FacilityItem[]
  loading: boolean
  onRefresh: () => void
}

export function ItFacilityList({
  facilities,
  loading,
  onRefresh,
}: ItFacilityListProps) {
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [editFacility, setEditFacility] = useState<FacilityItem | null>(null)
  const [deletingFacility, setDeletingFacility] = useState<FacilityItem | null>(
    null,
  )
  const [actionLoading, setActionLoading] = useState(false)

  const handleConfirmDelete = async () => {
    if (!deletingFacility) return
    setActionLoading(true)
    try {
      await deleteFacilityApi(deletingFacility.id)
      toast.success(
        `Fasilitas ${deletingFacility.name} berhasil dihapus & dinonaktifkan di SATUSEHAT!`,
      )
      setDeletingFacility(null)
      onRefresh()
    } catch {
      toast.error('Gagal menghapus fasilitas')
    } finally {
      setActionLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header matching Sketch home.png: "Fasilitas RS" & [Tambah Fasilitas] */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-teal-100 text-teal-800 ring-4 ring-teal-50">
            <Building2 className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Fasilitas RS
            </h1>
            <p className="text-xs text-slate-500">
              Pengelolaan unit poliklinik dan fasilitas rumah sakit terintegrasi SATUSEHAT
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

          {/* Button "Tambah Fasilitas" matching sketch home.png */}
          <Button
            onClick={() => setAddDialogOpen(true)}
            className="rounded-2xl bg-teal-700 px-5 py-2.5 font-bold text-white shadow-sm hover:bg-teal-800 gap-2"
          >
            <Plus className="size-4" />
            Tambah Fasilitas
          </Button>
        </div>
      </div>

      {/* Main Card: "List Fasilitas RS" matching sketch home.png */}
      <Card className="rounded-3xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <CardHeader className="border-b border-slate-100 px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CardTitle className="text-2xl font-extrabold tracking-tight text-slate-900">
                List Fasilitas RS
              </CardTitle>
              <div className="flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 ring-1 ring-teal-200">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75"></span>
                  <span className="relative inline-flex size-2 rounded-full bg-teal-500"></span>
                </span>
                SATUSEHAT Sync
              </div>
            </div>
            <Badge variant="outline" className="font-bold text-slate-600">
              {facilities.length} Fasilitas Terdaftar
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading && facilities.length === 0 ? (
            <div className="flex min-h-64 items-center justify-center p-8">
              <p className="text-sm text-slate-500">Memuat fasilitas RS...</p>
            </div>
          ) : facilities.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
              <Building2 className="size-12 text-slate-300" />
              <p className="text-lg font-bold text-slate-700">
                Belum ada fasilitas / poliklinik terdaftar
              </p>
              <p className="max-w-sm text-xs text-slate-500">
                Klik tombol &quot;Tambah Fasilitas&quot; di atas untuk mendaftarkan unit layanan baru ke SATUSEHAT.
              </p>
              <Button
                onClick={() => setAddDialogOpen(true)}
                className="mt-2 rounded-xl bg-teal-700 text-white hover:bg-teal-800 font-bold"
              >
                <Plus className="mr-1 size-4" /> Tambah Fasilitas Pertama
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/75 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th scope="col" className="px-6 py-4">
                      Kode / Identifier
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Nama Fasilitas / Poliklinik
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Dokter Bertugas
                    </th>
                    <th scope="col" className="px-6 py-4">
                      Status SATUSEHAT
                    </th>
                    <th scope="col" className="px-6 py-4 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {facilities.map((facility) => {
                    const isActive = facility.status === 'active'
                    const hasLocationId = Boolean(facility.satusehatLocationId)

                    return (
                      <tr
                        key={facility.id}
                        className={`transition-colors hover:bg-slate-50/80 ${
                          !isActive ? 'bg-slate-50/50 opacity-70' : ''
                        }`}
                      >
                        {/* Kode / Identifier */}
                        <td className="px-6 py-4 font-mono font-bold text-slate-900 text-sm">
                          <span className="rounded-lg bg-slate-100 px-2 py-1 border border-slate-200">
                            {facility.identifier}
                          </span>
                        </td>

                        {/* Nama Fasilitas */}
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900 text-base">
                            {facility.name}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {facility.description || 'Pelayanan Poli Rawat Jalan'}
                          </div>
                          {hasLocationId && (
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                              ID: {facility.satusehatLocationId}
                            </div>
                          )}
                        </td>

                        {/* Dokter Bertugas */}
                        <td className="px-6 py-4">
                          {facility.doctorNames && facility.doctorNames.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {facility.doctorNames.map((name, idx) => (
                                <Badge
                                  key={idx}
                                  variant="secondary"
                                  className="bg-indigo-50 text-indigo-800 border-indigo-200 text-xs font-semibold gap-1"
                                >
                                  <UserCheck className="size-3" />
                                  {name}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">
                              Belum ada dokter
                            </span>
                          )}
                        </td>

                        {/* Status SATUSEHAT */}
                        <td className="px-6 py-4">
                          {isActive ? (
                            <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-bold gap-1">
                              <CheckCircle2 className="size-3 text-emerald-700" />
                              Aktif di SATUSEHAT
                            </Badge>
                          ) : (
                            <Badge className="bg-slate-100 text-slate-700 border-slate-300 font-semibold gap-1">
                              <XCircle className="size-3 text-slate-500" />
                              Nonaktif
                            </Badge>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditFacility(facility)}
                              className="rounded-xl border-slate-200 text-xs font-bold hover:bg-slate-50 gap-1.5"
                            >
                              <Edit2 className="size-3.5" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeletingFacility(facility)}
                              className="rounded-xl text-rose-600 hover:bg-rose-50 hover:text-rose-700 text-xs font-bold gap-1"
                            >
                              <Trash2 className="size-3.5" />
                              Hapus
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Add Poli */}
      <DialogAddPoli
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onSuccess={onRefresh}
      />

      {/* Dialog Edit Poli */}
      <DialogEditPoli
        open={Boolean(editFacility)}
        onOpenChange={(next) => !next && setEditFacility(null)}
        facility={editFacility}
        onSuccess={onRefresh}
      />

      {/* Confirmation Dialog for Deleting / Deactivating Facility */}
      <ConfirmDialog
        open={Boolean(deletingFacility)}
        onOpenChange={(next) => !next && setDeletingFacility(null)}
        title="Konfirmasi Hapus Fasilitas"
        description={`Apakah Anda yakin ingin menghapus / menonaktifkan fasilitas "${deletingFacility?.name}" (${deletingFacility?.identifier})? Tindakan ini akan memperbarui status fasilitas di SATUSEHAT menjadi nonaktif.`}
        confirmText="Hapus Fasilitas"
        cancelText="Batal"
        variant="danger"
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}

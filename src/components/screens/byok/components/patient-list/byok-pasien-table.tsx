import * as React from 'react'
import { Clock, Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import type { EncounterItem } from '#/services/encounter-api.service'
import { ByokPasienTableRow } from './byok-pasien-table-row'

interface ByokPasienTableProps {
  encounters: EncounterItem[]
  searchQuery: string
  onPeriksaPasien: (encounter: EncounterItem) => void
  onOpenIssueDialog: (encounter: EncounterItem) => void
  onOpenReferralReviseDialog: (encounter: EncounterItem) => void
  onRegisterPatient: () => void
}

export function ByokPasienTable({
  encounters,
  searchQuery,
  onPeriksaPasien,
  onOpenIssueDialog,
  onOpenReferralReviseDialog,
  onRegisterPatient,
}: ByokPasienTableProps) {
  if (encounters.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-2.5 p-8 text-center">
        <Clock className="size-10 text-muted-foreground/30" />
        <p className="font-semibold text-foreground text-sm">
          {searchQuery
            ? 'Tidak ada pasien yang cocok dengan pencarian'
            : 'Belum ada antrian pasien'}
        </p>
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
          {searchQuery
            ? 'Silakan periksa kembali kata kunci pencarian nama atau NIK pasien.'
            : 'Pasien yang didaftarkan ke poliklinik atau melalui AI triase akan otomatis muncul di sini.'}
        </p>
        {!searchQuery && (
          <Button
            size="sm"
            variant="outline"
            onClick={onRegisterPatient}
            className="mt-2 text-xs rounded-xl gap-1.5 font-medium border-primary/30 text-primary hover:bg-primary/10"
          >
            <Plus className="size-3.5" />
            Daftarkan Pasien Baru ke Antrian
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-border/80 bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <tr>
            <th scope="col" className="px-5 py-3.5 w-20">
              Antrian
            </th>
            <th scope="col" className="px-5 py-3.5">
              Identitas Pasien & Keluhan
            </th>
            <th scope="col" className="px-5 py-3.5">
              Poliklinik
            </th>
            <th scope="col" className="px-5 py-3.5">
              Status Pelayanan
            </th>
            <th scope="col" className="px-5 py-3.5 text-right">
              Tindakan
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {encounters.map((encounter) => (
            <ByokPasienTableRow
              key={encounter.id}
              encounter={encounter}
              onPeriksaPasien={onPeriksaPasien}
              onOpenIssueDialog={onOpenIssueDialog}
              onOpenReferralReviseDialog={onOpenReferralReviseDialog}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

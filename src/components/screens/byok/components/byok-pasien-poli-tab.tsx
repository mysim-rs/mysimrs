import * as React from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Stethoscope,
  XCircle,
} from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '#/components/ui/card'
import type { EncounterItem } from '#/services/encounter-api.service'

interface ByokPasienPoliTabProps {
  encounters: EncounterItem[]
  onPeriksaPasien: (encounter: EncounterItem) => void
  selectedPoli?: string
  onSelectPoli?: (poli: string) => void
  availablePoliList?: { value: string; label: string }[]
}

export function ByokPasienPoliTab({
  encounters,
  onPeriksaPasien,
  selectedPoli,
  onSelectPoli,
  availablePoliList,
}: ByokPasienPoliTabProps) {
  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* List Pasien Card - Following dokter-screen.tsx design */}
      <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-border/70 pb-4 bg-muted/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CardTitle className="text-lg font-bold tracking-tight text-foreground">
                List Pasien
              </CardTitle>
              <div className="flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary ring-1 ring-primary/25">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
                  <span className="relative inline-flex size-2 rounded-full bg-primary"></span>
                </span>
                Realtime
              </div>
            </div>
            <Badge
              variant="outline"
              className="text-muted-foreground border-border text-xs font-mono"
            >
              Total: {encounters.length} Pasien
            </Badge>
          </div>
        </CardHeader>

        {/* Poliklinik Switching Pills */}
        {availablePoliList && onSelectPoli && (
          <div className="flex flex-wrap items-center gap-1.5 px-6 py-2.5 bg-muted/10 border-b border-border/60">
            <span className="text-xs font-medium text-muted-foreground mr-1">
              Poliklinik:
            </span>
            {availablePoliList.map((poli) => {
              const isActive = selectedPoli === poli.value
              return (
                <button
                  key={poli.value}
                  type="button"
                  onClick={() => onSelectPoli(poli.value)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
                      : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {poli.label}
                </button>
              )
            })}
          </div>
        )}

        <CardContent className="p-0">
          {encounters.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-2 p-8 text-center">
              <Clock className="size-10 text-muted-foreground/40" />
              <p className="font-medium text-foreground text-sm">
                Belum ada antrian pasien
              </p>
              <p className="text-xs text-muted-foreground">
                Pasien yang didaftarkan ke poliklinik akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/80 bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">
                      Antrian
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Nama Pasien
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Poliklinik
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {encounters.map((encounter) => {
                    const hasPharmacyIssue =
                      encounter.pharmacyStatus === 'issue'
                    const isInternalReferral =
                      encounter.actionType === 'rujukan_internal'
                    const isExternalReferral =
                      encounter.actionType === 'rujukan_eksternal'
                    const isReferralRejected =
                      isExternalReferral &&
                      encounter.referralStatus === 'rejected'
                    const isReferralPending =
                      isExternalReferral &&
                      encounter.referralStatus === 'pending'
                    const isReferralAccepted =
                      isExternalReferral &&
                      encounter.referralStatus === 'accepted'

                    const isFinished =
                      (encounter.status === 'finished' ||
                        isInternalReferral ||
                        isReferralAccepted) &&
                      !hasPharmacyIssue &&
                      !isReferralRejected

                    return (
                      <tr
                        key={encounter.id}
                        className={`transition-colors ${
                          hasPharmacyIssue
                            ? 'bg-amber-500/10 border-l-4 border-amber-500 font-medium'
                            : isReferralRejected
                              ? 'bg-destructive/10 border-l-4 border-destructive font-medium'
                              : isReferralPending
                                ? 'bg-sky-500/10'
                                : isInternalReferral
                                  ? 'bg-cyan-500/10'
                                  : isFinished
                                    ? 'hover:bg-muted/30'
                                    : 'hover:bg-muted/50'
                        }`}
                      >
                        <td className="px-5 py-3.5 font-bold text-primary text-sm font-mono">
                          {encounter.queueNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-foreground flex items-center gap-2">
                            <span>{encounter.patientName}</span>
                            {hasPharmacyIssue && (
                              <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/30 font-bold text-[10px] px-1.5 py-0">
                                Resep Bermasalah
                              </Badge>
                            )}
                            {isReferralRejected && (
                              <Badge className="bg-destructive/20 text-destructive border-destructive/30 font-bold text-[10px] px-1.5 py-0">
                                Rujukan Ditolak
                              </Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                            <span className="font-medium text-primary bg-primary/10 px-1.5 py-0.2 rounded border border-primary/20 text-[10px]">
                              52 Tahun
                            </span>
                            {encounter.patientNik && (
                              <span>NIK: {encounter.patientNik}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-muted-foreground">
                          {encounter.locationName}
                        </td>
                        <td className="px-5 py-3.5">
                          {hasPharmacyIssue ? (
                            <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/40 font-bold gap-1 text-[11px]">
                              <AlertTriangle className="size-3" />
                              Resep Bermasalah
                            </Badge>
                          ) : isInternalReferral ? (
                            <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/40 font-bold gap-1 text-[11px]">
                              <ArrowRight className="size-3" />
                              Pindah Poli
                            </Badge>
                          ) : isReferralRejected ? (
                            <Badge className="bg-destructive/20 text-destructive border-destructive/40 font-bold gap-1 text-[11px]">
                              <XCircle className="size-3" />
                              Rujukan Ditolak
                            </Badge>
                          ) : isReferralPending ? (
                            <Badge className="bg-sky-500/20 text-sky-400 border-sky-500/40 font-bold gap-1 text-[11px]">
                              <Clock className="size-3" />
                              Rujukan Menunggu
                            </Badge>
                          ) : isReferralAccepted ? (
                            <Badge className="bg-primary/20 text-primary border-primary/40 font-bold gap-1 text-[11px]">
                              <CheckCircle2 className="size-3" />
                              Rujukan Diterima
                            </Badge>
                          ) : encounter.status === 'arrived' ? (
                            <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[11px]">
                              Menunggu
                            </Badge>
                          ) : encounter.status === 'in-progress' ? (
                            <Badge className="bg-primary/20 text-primary border-primary/30 text-[11px] font-semibold">
                              Sedang Diperiksa
                            </Badge>
                          ) : encounter.status === 'finished' ? (
                            <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[11px]">
                              Selesai
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[11px]">
                              {encounter.status}
                            </Badge>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <Button
                            size="sm"
                            onClick={() => onPeriksaPasien(encounter)}
                            className="h-7 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-lg shadow-xs cursor-pointer"
                          >
                            <Stethoscope className="mr-1.5 size-3" />
                            Periksa Pasien
                          </Button>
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
    </div>
  )
}

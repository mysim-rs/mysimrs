import * as React from 'react'
import { Badge } from '#/components/ui/badge'
import { calculateAge } from '#/lib/utils'
import type { EncounterItem } from '#/services/encounter-api.service'
import { ByokPasienActionButton } from './byok-pasien-action-button'
import { ByokPasienStatusBadge } from './byok-pasien-status-badge'

interface ByokPasienTableRowProps {
  encounter: EncounterItem
  onPeriksaPasien: (encounter: EncounterItem) => void
  onOpenIssueDialog: (encounter: EncounterItem) => void
  onOpenReferralReviseDialog: (encounter: EncounterItem) => void
}

export function ByokPasienTableRow({
  encounter,
  onPeriksaPasien,
  onOpenIssueDialog,
  onOpenReferralReviseDialog,
}: ByokPasienTableRowProps) {
  const hasPharmacyIssue = encounter.pharmacyStatus === 'issue'
  const isInternalReferral = encounter.actionType === 'rujukan_internal'
  const isExternalReferral = encounter.actionType === 'rujukan_eksternal'
  const isReferralRejected =
    isExternalReferral && encounter.referralStatus === 'rejected'
  const isReferralPending =
    isExternalReferral && encounter.referralStatus === 'pending'
  const isReferralAccepted =
    isExternalReferral && encounter.referralStatus === 'accepted'

  const isFinished =
    (encounter.status === 'finished' ||
      isInternalReferral ||
      isReferralAccepted) &&
    !hasPharmacyIssue &&
    !isReferralRejected

  return (
    <tr
      className={`transition-colors ${
        hasPharmacyIssue
          ? 'bg-amber-500/10 border-l-4 border-amber-500'
          : isReferralRejected
            ? 'bg-rose-500/10 border-l-4 border-rose-500'
            : isReferralPending
              ? 'bg-sky-500/5'
              : isInternalReferral
                ? 'bg-cyan-500/5'
                : isFinished
                  ? 'hover:bg-muted/30 opacity-90'
                  : 'hover:bg-muted/50'
      }`}
    >
      {/* Queue Number */}
      <td className="px-5 py-3.5 font-bold text-primary text-base font-mono align-top pt-4">
        {encounter.queueNumber}
      </td>

      {/* Patient Info & Complaint */}
      <td className="px-5 py-3.5 align-top">
        <div className="font-semibold text-foreground text-sm flex items-center gap-2 flex-wrap">
          <span>{encounter.patientName}</span>
          {hasPharmacyIssue && (
            <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/40 font-bold text-[10px] px-2 py-0">
              Resep Bermasalah
            </Badge>
          )}
          {isReferralRejected && (
            <Badge className="bg-rose-500/20 text-rose-400 border-rose-500/40 font-bold text-[10px] px-2 py-0">
              Rujukan Ditolak
            </Badge>
          )}
        </div>

        <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-1 flex-wrap font-sans">
          {encounter.patientBirthDate && (
            <span className="font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20 text-[10px]">
              {calculateAge(encounter.patientBirthDate)}
            </span>
          )}
          {encounter.patientGender && (
            <span className="capitalize">
              {encounter.patientGender === 'male' ||
              encounter.patientGender === 'laki-laki'
                ? 'Laki-laki'
                : 'Perempuan'}
            </span>
          )}
          {encounter.patientNik && (
            <span className="font-mono text-muted-foreground/80">
              NIK: {encounter.patientNik}
            </span>
          )}
        </div>

        {/* Initial Complaint / Anamnesis */}
        {encounter.complaint && (
          <div className="mt-1 text-[11px] text-foreground/80 bg-muted/30 px-2.5 py-1 rounded-lg border border-border/40 inline-block max-w-md">
            <span className="font-medium text-muted-foreground">
              Keluhan:{' '}
            </span>
            <span>"{encounter.complaint}"</span>
          </div>
        )}
      </td>

      {/* Poliklinik Location */}
      <td className="px-5 py-3.5 text-muted-foreground text-xs align-top pt-4">
        <span className="font-medium text-foreground">
          {encounter.locationName}
        </span>
      </td>

      {/* Status Badges */}
      <td className="px-5 py-3.5 align-top pt-4">
        <ByokPasienStatusBadge encounter={encounter} />
      </td>

      {/* Actions Column */}
      <td className="px-5 py-3.5 text-right align-top pt-4">
        <ByokPasienActionButton
          encounter={encounter}
          onPeriksaPasien={onPeriksaPasien}
          onOpenIssueDialog={onOpenIssueDialog}
          onOpenReferralReviseDialog={onOpenReferralReviseDialog}
        />
      </td>
    </tr>
  )
}

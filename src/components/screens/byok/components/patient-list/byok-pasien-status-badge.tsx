import * as React from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import type { EncounterItem } from '#/services/encounter-api.service'

interface ByokPasienStatusBadgeProps {
  encounter: EncounterItem
}

export function ByokPasienStatusBadge({ encounter }: ByokPasienStatusBadgeProps) {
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

  if (hasPharmacyIssue) {
    return (
      <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/40 font-bold gap-1 text-[11px]">
        <AlertTriangle className="size-3" />
        Resep Bermasalah
      </Badge>
    )
  }

  if (isInternalReferral) {
    return (
      <Badge className="bg-cyan-500/20 text-cyan-400 border-cyan-500/40 font-bold gap-1 text-[11px]">
        <ArrowRight className="size-3" />
        Pindah ke Poli{' '}
        {encounter.referralTargetLocationName || encounter.referralTargetLocation}
      </Badge>
    )
  }

  if (isReferralRejected) {
    return (
      <Badge
        className="bg-rose-500/20 text-rose-400 border-rose-500/40 font-bold gap-1 text-[11px]"
        title={encounter.referralRejectionReason || ''}
      >
        <XCircle className="size-3" />
        Rujukan Ditolak RS B
      </Badge>
    )
  }

  if (isReferralPending) {
    return (
      <Badge className="bg-sky-500/20 text-sky-400 border-sky-500/40 font-bold gap-1 text-[11px]">
        <Clock className="size-3" />
        Rujukan Menunggu RS B
      </Badge>
    )
  }

  if (isReferralAccepted) {
    return (
      <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/40 font-bold gap-1 text-[11px]">
        <CheckCircle2 className="size-3" />
        Rujukan Diterima RS B
      </Badge>
    )
  }

  if (encounter.actionType === 'rawat_inap') {
    return (
      <Badge className="bg-indigo-500/20 text-indigo-400 border-indigo-500/40 font-bold gap-1 text-[11px]">
        <Activity className="size-3" />
        Rawat Inap ({encounter.ward || 'Bangsal'})
      </Badge>
    )
  }

  if (encounter.status === 'arrived') {
    return (
      <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[11px] font-medium gap-1">
        <Clock className="size-3" />
        Menunggu
      </Badge>
    )
  }

  if (encounter.status === 'in-progress') {
    return (
      <Badge className="bg-primary/20 text-primary border-primary/30 text-[11px] font-semibold gap-1.5">
        <span className="relative flex size-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
          <span className="relative inline-flex size-2 rounded-full bg-primary"></span>
        </span>
        Sedang Diperiksa
      </Badge>
    )
  }

  if (isFinished || encounter.status === 'finished') {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[11px] font-medium gap-1">
        <CheckCircle2 className="size-3" />
        Selesai
      </Badge>
    )
  }

  return (
    <Badge variant="outline" className="text-[11px]">
      {encounter.status}
    </Badge>
  )
}

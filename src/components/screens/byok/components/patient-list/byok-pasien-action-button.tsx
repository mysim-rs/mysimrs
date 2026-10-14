import * as React from 'react'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  Send,
  Stethoscope,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import type { EncounterItem } from '#/services/encounter-api.service'

interface ByokPasienActionButtonProps {
  encounter: EncounterItem
  onPeriksaPasien: (encounter: EncounterItem) => void
  onOpenIssueDialog: (encounter: EncounterItem) => void
  onOpenReferralReviseDialog: (encounter: EncounterItem) => void
}

export function ByokPasienActionButton({
  encounter,
  onPeriksaPasien,
  onOpenIssueDialog,
  onOpenReferralReviseDialog,
}: ByokPasienActionButtonProps) {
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

  if (encounter.status === 'planned') {
    return (
      <Button size="sm" variant="outline" disabled>
        <Clock className="size-3.5" />
        <span>Belum Hadir</span>
      </Button>
    )
  }
  if (hasPharmacyIssue) {
    return (
      <Button
        size="sm"
        onClick={() => onOpenIssueDialog(encounter)}
        className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold shadow-xs text-xs gap-1.5 cursor-pointer"
      >
        <AlertTriangle className="size-3.5" />
        <span>Lihat Detail / Edit Resep</span>
      </Button>
    )
  }

  if (isReferralRejected) {
    return (
      <Button
        size="sm"
        onClick={() => onOpenReferralReviseDialog(encounter)}
        className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-xs text-xs gap-1.5 cursor-pointer"
      >
        <Send className="size-3.5" />
        <span>Ubah / Pindah Rujukan</span>
      </Button>
    )
  }

  if (isInternalReferral) {
    return (
      <Button
        size="sm"
        disabled
        variant="outline"
        className="rounded-xl bg-cyan-500/10 font-semibold text-cyan-400 border-cyan-500/30 opacity-90 cursor-not-allowed text-xs"
      >
        Pindah Poli
      </Button>
    )
  }

  if (isReferralPending) {
    return (
      <Button
        size="sm"
        disabled
        variant="outline"
        className="rounded-xl bg-sky-500/10 font-semibold text-sky-400 border-sky-500/30 opacity-90 cursor-not-allowed text-xs"
      >
        Menunggu RS B
      </Button>
    )
  }

  if (
    isFinished ||
    encounter.status === 'finished' ||
    encounter.actionType === 'rawat_inap' ||
    isReferralAccepted
  ) {
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={() => onPeriksaPasien(encounter)}
        className="rounded-xl bg-emerald-500/10 font-semibold text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20 text-xs gap-1.5 cursor-pointer"
      >
        <CheckCircle2 className="size-3.5 text-emerald-500" />
        <span>Lihat Rekam Medis</span>
      </Button>
    )
  }

  if (encounter.status === 'in-progress') {
    return (
      <Button
        size="sm"
        onClick={() => onPeriksaPasien(encounter)}
        className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs text-xs gap-1.5 cursor-pointer active:scale-95 transition"
      >
        <Bot className="size-3.5" />
        <span>Lanjutkan Periksa (AI)</span>
      </Button>
    )
  }

  return (
    <Button
      size="sm"
      onClick={() => onPeriksaPasien(encounter)}
      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs text-xs gap-1.5 cursor-pointer active:scale-95 transition"
    >
      <Stethoscope className="size-3.5" />
      <span>Panggil / Periksa</span>
    </Button>
  )
}

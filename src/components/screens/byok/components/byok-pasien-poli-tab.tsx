import * as React from 'react'
import { useDispatch } from 'react-redux'

import { Card, CardContent, CardHeader } from '#/components/ui/card'
import { openPoliQueueRegistration } from '#/store/app-slice'
import { PoliQueueDialog } from '#/components/patients/poli-queue-dialog'
import { DoctorPrescriptionIssueDialog } from '#/components/doctor/doctor-prescription-issue-dialog'
import { DoctorReferralReviseDialog } from '#/components/doctor/doctor-referral-revise-dialog'
import type { AppDispatch } from '#/store/store'
import type { EncounterItem } from '#/services/encounter-api.service'
import type { CenterDocTab } from '../types'
import {
  ByokPasienFilters,
  type FilterStats,
  type StatusFilterType,
} from './patient-list/byok-pasien-filters'
import { ByokPasienTable } from './patient-list/byok-pasien-table'

interface ByokPasienPoliTabProps {
  encounters: EncounterItem[]
  onPeriksaPasien: (encounter: EncounterItem) => void
  selectedPoli?: string
  onReload?: () => void
  onOpenDocTab?: (tabDef: Omit<CenterDocTab, 'canClose'>) => void
}

export function ByokPasienPoliTab({
  encounters,
  onPeriksaPasien,
  onReload,
}: ByokPasienPoliTabProps) {
  const dispatch = useDispatch<AppDispatch>()

  const [searchQuery, setSearchQuery] = React.useState('')
  const [statusFilter, setStatusFilter] =
    React.useState<StatusFilterType>('all')

  // Dialog states for prescription issues & referral revisions
  const [selectedIssueEncounter, setSelectedIssueEncounter] =
    React.useState<EncounterItem | null>(null)
  const [issueDialogOpen, setIssueDialogOpen] = React.useState(false)
  const [selectedRejectedReferral, setSelectedRejectedReferral] =
    React.useState<EncounterItem | null>(null)
  const [referralReviseDialogOpen, setReferralReviseDialogOpen] =
    React.useState(false)

  // Filter encounters by search query and category
  const filteredEncounters = React.useMemo(() => {
    return encounters.filter((enc) => {
      const matchesSearch =
        !searchQuery.trim() ||
        enc.patientName
          .toLowerCase()
          .includes(searchQuery.toLowerCase().trim()) ||
        (enc.patientNik && enc.patientNik.includes(searchQuery.trim())) ||
        enc.queueNumber
          .toLowerCase()
          .includes(searchQuery.toLowerCase().trim()) ||
        (enc.complaint &&
          enc.complaint
            .toLowerCase()
            .includes(searchQuery.toLowerCase().trim()))

      if (!matchesSearch) return false

      const hasPharmacyIssue = enc.pharmacyStatus === 'issue'
      const isInternalReferral = enc.actionType === 'rujukan_internal'
      const isExternalReferral = enc.actionType === 'rujukan_eksternal'
      const isReferralRejected =
        isExternalReferral && enc.referralStatus === 'rejected'
      const isReferralAccepted =
        isExternalReferral && enc.referralStatus === 'accepted'
      const isFinished =
        (enc.status === 'finished' ||
          isInternalReferral ||
          isReferralAccepted) &&
        !hasPharmacyIssue &&
        !isReferralRejected

      if (statusFilter === 'waiting') {
        return (
          enc.status === 'arrived' && !hasPharmacyIssue && !isReferralRejected
        )
      }
      if (statusFilter === 'in-progress') {
        return (
          enc.status === 'in-progress' &&
          !hasPharmacyIssue &&
          !isReferralRejected
        )
      }
      if (statusFilter === 'issue') {
        return hasPharmacyIssue || isReferralRejected
      }
      if (statusFilter === 'referral') {
        return isInternalReferral || isExternalReferral
      }
      if (statusFilter === 'finished') {
        return isFinished
      }
      return true
    })
  }, [encounters, searchQuery, statusFilter])

  // Count stats
  const stats: FilterStats = React.useMemo(() => {
    let waiting = 0
    let inProgress = 0
    let issue = 0
    let referral = 0
    let finished = 0

    encounters.forEach((enc) => {
      const hasPharmacyIssue = enc.pharmacyStatus === 'issue'
      const isInternalReferral = enc.actionType === 'rujukan_internal'
      const isExternalReferral = enc.actionType === 'rujukan_eksternal'
      const isReferralRejected =
        isExternalReferral && enc.referralStatus === 'rejected'
      const isReferralAccepted =
        isExternalReferral && enc.referralStatus === 'accepted'

      if (hasPharmacyIssue || isReferralRejected) {
        issue++
      } else if (isInternalReferral || isExternalReferral) {
        referral++
      } else if (enc.status === 'finished' || isReferralAccepted) {
        finished++
      } else if (enc.status === 'in-progress') {
        inProgress++
      } else if (enc.status === 'arrived') {
        waiting++
      }
    })

    return {
      total: encounters.length,
      waiting,
      inProgress,
      issue,
      referral,
      finished,
    }
  }, [encounters])

  const handleOpenIssueDialog = (encounter: EncounterItem) => {
    setSelectedIssueEncounter(encounter)
    setIssueDialogOpen(true)
  }

  const handleOpenReferralReviseDialog = (encounter: EncounterItem) => {
    setSelectedRejectedReferral(encounter)
    setReferralReviseDialogOpen(true)
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-16">
      {/* Main List Pasien Card */}
      <Card className="border-border/80 bg-card shadow-xs rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-border/70 p-4 bg-muted/20">
          <ByokPasienFilters
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            filteredCount={filteredEncounters.length}
            stats={stats}
          />
        </CardHeader>

        <CardContent className="p-0">
          <ByokPasienTable
            encounters={filteredEncounters}
            searchQuery={searchQuery}
            onPeriksaPasien={onPeriksaPasien}
            onOpenIssueDialog={handleOpenIssueDialog}
            onOpenReferralReviseDialog={handleOpenReferralReviseDialog}
            onRegisterPatient={() => dispatch(openPoliQueueRegistration())}
          />
        </CardContent>
      </Card>

      {/* Poli Queue Registration Dialog */}
      <PoliQueueDialog onSuccess={onReload} />

      {/* Doctor Prescription Issue & Revision Dialog */}
      <DoctorPrescriptionIssueDialog
        open={issueDialogOpen}
        onOpenChange={setIssueDialogOpen}
        encounter={selectedIssueEncounter}
        onSuccess={() => onReload?.()}
      />

      {/* Doctor Referral Revision / Re-route Dialog */}
      <DoctorReferralReviseDialog
        open={referralReviseDialogOpen}
        onOpenChange={setReferralReviseDialogOpen}
        encounter={selectedRejectedReferral}
        onSuccess={() => onReload?.()}
      />
    </div>
  )
}

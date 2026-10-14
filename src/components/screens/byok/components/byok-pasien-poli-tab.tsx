import * as React from 'react'
import { useDispatch } from 'react-redux'

import { Card, CardContent, CardHeader } from '#/components/ui/card'
import { formatDateString } from '#/helpers/schedule-date.helper'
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

import type { DoctorQueueSession } from '#/types/doctor-queue'

interface ByokPasienPoliTabProps {
  encounters: EncounterItem[]
  onPeriksaPasien: (encounter: EncounterItem) => void
  selectedPoli: string
  onPoliChange: (poli: string) => void
  availablePoliList: { value: string; label: string }[]
  availableSessions: DoctorQueueSession[]
  queueDate: string
  onQueueDateChange: (date: string) => void
  selectedScheduleId: string
  onScheduleChange: (scheduleId: string) => void
  onReload?: () => void
  onOpenDocTab?: (tabDef: Omit<CenterDocTab, 'canClose'>) => void
}

export function ByokPasienPoliTab({
  encounters,
  onPeriksaPasien,
  selectedPoli,
  onPoliChange,
  availablePoliList,
  availableSessions,
  queueDate,
  onQueueDateChange,
  selectedScheduleId,
  onScheduleChange,
  onReload,
}: ByokPasienPoliTabProps) {
  const dispatch = useDispatch<AppDispatch>()
  const hasActiveSession = availableSessions.some(
    (session) =>
      session.isActive &&
      (selectedPoli === 'ALL' ||
        session.locationIdentifier === selectedPoli),
  )
  const showOffShiftMessage =
    queueDate === formatDateString(new Date()) &&
    !selectedScheduleId &&
    !hasActiveSession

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

      if (enc.status === 'planned') {
        return statusFilter === 'all' || statusFilter === 'planned'
      }
      if (statusFilter === 'planned') return false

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
          (enc.status === 'arrived' || enc.status === 'triaged') &&
          !hasPharmacyIssue &&
          !isReferralRejected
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
    let planned = 0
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

      if (enc.status === 'planned') {
        planned++
      } else if (hasPharmacyIssue || isReferralRejected) {
        issue++
      } else if (isInternalReferral || isExternalReferral) {
        referral++
      } else if (enc.status === 'finished' || isReferralAccepted) {
        finished++
      } else if (enc.status === 'in-progress') {
        inProgress++
      } else if (enc.status === 'arrived' || enc.status === 'triaged') {
        waiting++
      }
    })

    return {
      total: encounters.length,
      planned,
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
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Poliklinik
            <select
              value={selectedPoli}
              onChange={(event) => onPoliChange(event.target.value)}
              className="h-9 min-w-44 rounded-lg border border-border bg-background px-3 text-foreground"
            >
              {availablePoliList.map((poli) => (
                <option key={poli.value} value={poli.value}>
                  {poli.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Tanggal praktik
            <input
              type="date"
              required
              value={queueDate}
              onChange={(event) => {
                if (event.target.value) onQueueDateChange(event.target.value)
              }}
              className="h-9 rounded-lg border border-border bg-background px-3 text-foreground"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Sesi praktik
            <select
              value={selectedScheduleId}
              onChange={(event) => onScheduleChange(event.target.value)}
              className="h-9 min-w-52 rounded-lg border border-border bg-background px-3 text-foreground"
            >
              <option value="">Sesi aktif / semua sesi</option>
              {availableSessions
                .filter(
                  (session) =>
                    selectedPoli === 'ALL' ||
                    session.locationIdentifier === selectedPoli,
                )
                .map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.sessionLabel} ({session.startTime}–
                    {session.endTime})
                  </option>
                ))}
            </select>
          </label>
        </div>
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
        {showOffShiftMessage && (
          <p className="px-4 pt-3 text-xs text-muted-foreground">
            Tidak ada sesi praktik aktif saat ini. Ubah tanggal atau pilih sesi
            lain bila tersedia.
          </p>
        )}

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

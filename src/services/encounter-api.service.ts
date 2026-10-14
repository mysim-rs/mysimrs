import axios from 'axios'
import { broadcastQueueUpdate } from '#/lib/realtime-events'

import type {
  DoctorQueueFilters,
  DoctorQueueSession,
} from '#/types/doctor-queue'

export type EncounterItem = {
  id: string
  resourceType: string
  satusehatOrganization: string
  satusehatId: string | null
  patientId: string
  patientSatusehatId: string | null
  patientName: string
  patientNik: string | null
  queueNumber: string
  locationId: string
  locationName: string
  locationIdentifier: string
  practitionerId: string | null
  practitionerName: string | null
  status:
    | 'planned'
    | 'arrived'
    | 'triaged'
    | 'in-progress'
    | 'onleave'
    | 'finished'
    | 'cancelled'
  complaint?: string | null
  encounterType?: 'ambulatory' | 'inpatient'
  ward?: string | null
  room?: string | null
  assessment?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
    diagnosis?: string
    diagnosisCode?: string
    notes?: string
  } | null
  actionType?: string | null
  actionDetails?: Record<string, unknown> | null
  satusehatObservationIds?: string[] | null
  satusehatConditionId?: string | null
  satusehatMedicationRequestId?: string | null
  satusehatServiceRequestId?: string | null
  // Pharmacy fields
  prescription?: string | null
  pharmacyQueueNumber?: string | null
  pharmacyStatus?:
    'pending' | 'issue' | 'revised' | 'prepared' | 'completed' | null
  pharmacyIssueMessage?: string | null
  pharmacyIssueAt?: string | null
  pharmacyPreparedAt?: string | null
  pharmacyDispensedAt?: string | null
  // Referral fields
  referralType?: 'internal' | 'eksternal' | null
  referralStatus?: 'pending' | 'accepted' | 'rejected' | null
  referralTargetHospital?: string | null
  referralTargetLocation?: string | null
  referralTargetLocationName?: string | null
  referralSchedule?: string | null
  referralReason?: string | null
  referralRejectionReason?: string | null
  referralProcessedAt?: string | null
  referralProcessedBy?: string | null
  referralAcceptedEncounterId?: string | null
  periodStart: string
  periodEnd: string | null
  satusehatLastSyncedAt?: string | null
  createdAt: string
  updatedAt: string
  // Patient Demographics
  patientBirthDate?: string | null
  patientGender?: string | null
  patientHealthHistory?: string | null
  patientAllergyHistory?: string | null
}

export type CreateEncounterInput = {
  patientId: string
  locationIdentifier: string
  complaint?: string
  examinationTime?: string
  practitionerId?: string
  practitionerName?: string
}

export type DoctorAssessmentInput = {
  encounterId: string
  assessment: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
    diagnosis?: string
    diagnosisCode?: string
    notes?: string
  }
  actionType:
    | 'rujukan_internal'
    | 'rujukan_eksternal'
    | 'penunjang'
    | 'rawat_inap'
    | 'resep_obat'
    | 'none'
  actionDetails?: Record<string, unknown>
}

export type DoctorQueueResult = {
  data: EncounterItem[]
  sessions: DoctorQueueSession[]
}

export async function fetchDoctorQueue(params?: DoctorQueueFilters) {
  const res = await axios.get<DoctorQueueResult>(
    '/api/encounters/doctor-queue',
    { params },
  )
  return res.data
}

export async function fetchEncounters(params?: {
  locationIdentifier?: string
  status?: string
  encounterType?: 'ambulatory' | 'inpatient'
  ward?: string
  patientId?: string
  pharmacyQueue?: boolean
  pharmacyStatus?: string
  incomingReferrals?: boolean
  referralStatus?: string
}) {
  const res = await axios.get<{ data: EncounterItem[] }>('/api/encounters', {
    params,
  })
  return res.data.data
}

export async function createPoliQueue(input: CreateEncounterInput) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters',
    input,
  )
  broadcastQueueUpdate({
    type: 'QUEUE_CREATED',
    encounterId: res.data.data?.id,
    patientName: res.data.data?.patientName,
  })
  return res.data.data
}

export async function updateEncounterStatus(
  encounterId: string,
  status: EncounterItem['status'],
) {
  const res = await axios.patch<{ data: EncounterItem }>(
    `/api/encounters/${encounterId}`,
    { status },
  )
  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId,
    patientName: res.data.data?.patientName,
  })
  return res.data.data
}

export async function submitAssessment(input: DoctorAssessmentInput) {
  const res = await axios.post<{
    data: {
      encounter: EncounterItem
      inpatientEncounter?: EncounterItem | null
    }
  }>('/api/encounters/assessment', input)
  return res.data.data
}

export async function dischargeInpatient(encounterId: string) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/discharge',
    { encounterId },
  )
  return res.data.data
}

export async function reportPharmacyIssue(
  encounterId: string,
  issueMessage: string,
) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/pharmacy-issue',
    { encounterId, issueMessage },
  )
  return res.data.data
}

export async function revisePrescription(
  encounterId: string,
  revisedPrescription: string,
) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/revise-prescription',
    { encounterId, revisedPrescription },
  )
  return res.data.data
}

export async function preparePharmacyMedication(encounterId: string) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/pharmacy-prepare',
    { encounterId },
  )
  return res.data.data
}

export async function completePharmacyDispense(encounterId: string) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/pharmacy-dispense',
    { encounterId },
  )
  return res.data.data
}

export async function acceptReferral(
  encounterId: string,
  confirmedSchedule?: string,
) {
  const res = await axios.post<{
    data: { originalEncounter: EncounterItem; newEncounter: EncounterItem }
  }>('/api/encounters/referral-accept', {
    encounterId,
    confirmedSchedule,
  })
  return res.data.data
}

export async function rejectReferral(
  encounterId: string,
  rejectionReason: string,
) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/referral-reject',
    {
      encounterId,
      rejectionReason,
    },
  )
  return res.data.data
}

export async function reviseReferral(
  encounterId: string,
  data: {
    targetHospital?: string
    targetPoli?: string
    schedule?: string
    referralReason?: string
    actionType?: string
  },
) {
  const res = await axios.post<{ data: EncounterItem }>(
    '/api/encounters/referral-revise',
    {
      encounterId,
      ...data,
    },
  )
  return res.data.data
}

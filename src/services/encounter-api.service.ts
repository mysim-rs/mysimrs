import axios from 'axios'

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
  status: 'planned' | 'arrived' | 'triaged' | 'in-progress' | 'onleave' | 'finished' | 'cancelled'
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
  pharmacyStatus?: 'pending' | 'issue' | 'revised' | 'prepared' | 'completed' | null
  pharmacyIssueMessage?: string | null
  pharmacyIssueAt?: string | null
  pharmacyPreparedAt?: string | null
  pharmacyDispensedAt?: string | null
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

export async function fetchEncounters(params?: {
  locationIdentifier?: string
  status?: string
  encounterType?: 'ambulatory' | 'inpatient'
  ward?: string
  patientId?: string
  pharmacyQueue?: boolean
  pharmacyStatus?: string
}) {
  const res = await axios.get<{ data: EncounterItem[] }>('/api/encounters', {
    params,
  })
  return res.data.data
}

export async function createPoliQueue(input: CreateEncounterInput) {
  const res = await axios.post<{ data: EncounterItem }>('/api/encounters', input)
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

export async function reportPharmacyIssue(encounterId: string, issueMessage: string) {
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


import { http } from '#/lib/http'
import type { PatientCreateRequest } from '#/types/patient-registration'

export type PatientListItem = {
  id: string
  resourceType: string
  satusehatOrganization: string
  satusehatId: string | null
  nameText: string
  nik: string | null
  nikIbu: string | null
  gender: string | null
  birthDate: string | null
  active: boolean
  createdAt: string
  updatedAt: string
}

export async function createPatient(
  payload: PatientCreateRequest,
): Promise<{ data: { id: string } }> {
  const response = await http.post<{ data: { id: string } }>(
    '/patients',
    payload,
    { timeout: 20_000 },
  )

  return response.data
}

export async function fetchPatients(params?: {
  name?: string
  nik?: string
  satusehatId?: string
}): Promise<{ data: PatientListItem[] }> {
  const response = await http.get<{ data: PatientListItem[] }>('/patients', {
    params,
    timeout: 15_000,
  })

  return response.data
}

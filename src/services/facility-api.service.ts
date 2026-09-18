import axios from 'axios'

export type FacilityItem = {
  id: string
  satusehatOrganization: string
  satusehatLocationId: string | null
  identifier: string
  name: string
  description?: string | null
  physicalType: string
  status: 'active' | 'suspended' | 'inactive'
  doctorIds?: string[] | null
  doctorNames?: string[] | null
  satusehatLastSyncedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type DoctorUser = {
  id: string
  name: string
  email: string
  role: string
  satusehatOrganization: string
}

export type HospitalProfileItem = {
  id: string
  satusehatOrganization: string
  satusehatOrgId: string
  name: string
  phone?: string | null
  email?: string | null
  address?: string | null
  city?: string | null
  postalCode?: string | null
  active: boolean
  satusehatLastSyncedAt?: string | null
  updatedAt: string
}

export async function fetchFacilities(): Promise<FacilityItem[]> {
  const res = await axios.get<{ data: FacilityItem[] }>('/api/facilities')
  return res.data.data
}

export async function createFacilityApi(payload: {
  name: string
  identifier: string
  description?: string
  physicalType?: string
  doctorIds?: string[]
}): Promise<FacilityItem> {
  const res = await axios.post<{ data: FacilityItem }>('/api/facilities', payload)
  return res.data.data
}

export async function updateFacilityApi(payload: {
  id: string
  name?: string
  identifier?: string
  description?: string
  physicalType?: string
  status?: 'active' | 'suspended' | 'inactive'
  doctorIds?: string[]
}): Promise<FacilityItem> {
  const res = await axios.put<{ data: FacilityItem }>('/api/facilities/update', payload)
  return res.data.data
}

export async function deleteFacilityApi(id: string): Promise<{ success: boolean; deletedId: string; name: string }> {
  const res = await axios.post<{ data: { success: boolean; deletedId: string; name: string } }>('/api/facilities/delete', { id })
  return res.data.data
}

export async function fetchHospitalDoctors(): Promise<DoctorUser[]> {
  const res = await axios.get<{ data: DoctorUser[] }>('/api/facilities/doctors')
  return res.data.data
}

export async function fetchHospitalProfile(): Promise<HospitalProfileItem> {
  const res = await axios.get<{ data: HospitalProfileItem }>('/api/hospital-profile')
  return res.data.data
}

export async function updateHospitalProfileApi(payload: {
  name: string
  phone?: string
  email?: string
  address?: string
  city?: string
  postalCode?: string
  active?: boolean
}): Promise<HospitalProfileItem> {
  const res = await axios.put<{ data: HospitalProfileItem }>('/api/hospital-profile', payload)
  return res.data.data
}

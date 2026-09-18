import { describe, expect, test } from 'bun:test'

import {
  createFacility,
  deleteFacility,
  getHospitalProfile,
  listFacilities,
  listHospitalDoctors,
  updateFacility,
  updateHospitalProfile,
} from '@/services/facility.service'

describe('Admin IT - Hospital Facilities & Profile Workflow', () => {
  test('lists facilities and doctors, auto-seeding defaults from config', async () => {
    // 1. List facilities for Organization A
    const facilities = await listFacilities('A')
    expect(facilities.length).toBeGreaterThanOrEqual(5)

    const poliUmum = facilities.find((f) => f.identifier === 'POLI-UMUM')
    expect(poliUmum).toBeDefined()
    expect(poliUmum?.name).toBe('Poliklinik Umum')
    expect(poliUmum?.status).toBe('active')

    // 2. List hospital doctors
    const doctors = await listHospitalDoctors('A')
    expect(doctors.length).toBeGreaterThanOrEqual(1)
  })

  test('creates new facility, assigns doctor, and syncs to SATUSEHAT', async () => {
    const doctors = await listHospitalDoctors('A')
    const sampleDoctorId = doctors[0]?.id ? [doctors[0].id] : []

    const randomSuffix = Math.floor(Math.random() * 900 + 100)
    const newPoli = await createFacility('A', {
      name: `Poliklinik Mata ${randomSuffix}`,
      identifier: `POLI-MATA-${randomSuffix}`,
      description: 'Layanan pemeriksaan kesehatan mata dan refraksi',
      physicalType: 'ro',
      doctorIds: sampleDoctorId,
    })

    expect(newPoli.id).toBeDefined()
    expect(newPoli.identifier).toBe(`POLI-MATA-${randomSuffix}`)
    expect(newPoli.name).toBe(`Poliklinik Mata ${randomSuffix}`)
    expect(newPoli.status).toBe('active')
    if (sampleDoctorId.length > 0) {
      expect(newPoli.doctorNames?.length).toBeGreaterThanOrEqual(1)
    }

    // 3. Update facility
    const updated = await updateFacility('A', newPoli.id, {
      name: `Poliklinik Mata & Lasik ${randomSuffix}`,
      description: 'Layanan spesialis mata dan bedah refraktif',
    })

    expect(updated.name).toBe(`Poliklinik Mata & Lasik ${randomSuffix}`)

    // 4. Delete / deactive facility
    const deleteResult = await deleteFacility('A', newPoli.id)
    expect(deleteResult.success).toBe(true)
    expect(deleteResult.deletedId).toBe(newPoli.id)
  })

  test('manages hospital profile and syncs with SATUSEHAT Organization', async () => {
    const profile = await getHospitalProfile('A')
    expect(profile.satusehatOrgId).toBeDefined()
    expect(profile.satusehatOrganization).toBe('A')

    // Update profile
    const updatedProfile = await updateHospitalProfile('A', {
      name: profile.name,
      phone: '+6281227107395',
      email: 'admin.it@rsa.local',
      address: 'Jl. Kesehatan Raya No. 10',
      city: 'Jakarta Pusat',
      postalCode: '10110',
    })

    expect(updatedProfile.phone).toBe('+6281227107395')
    expect(updatedProfile.email).toBe('admin.it@rsa.local')
  })
})

import { describe, expect, it, beforeAll, spyOn } from 'bun:test'
import axios from 'axios'
import { eq, desc } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import {
  toolKirimResepFarmasi,
  toolRujukanInternal,
  toolRujukanEksternal,
  toolKirimRawatInap,
} from '#/components/screens/byok/tools/doctor-agent-tools'
import {
  createEncounter,
  listEncounters,
  submitDoctorAssessment,
  reviseDoctorPrescription,
  reviseDoctorReferral,
  acceptIncomingReferral,
} from '#/services/encounter.service'
import type { EncounterItem } from '#/services/encounter-api.service'

beforeAll(() => {
  // Hook axios.post to internal services for integration in test environment
  spyOn(axios, 'post').mockImplementation(async (url: string, data: any) => {
    if (url === '/api/encounters/assessment') {
      const result = await submitDoctorAssessment('A', data)
      return { data: { data: result } } as any
    }
    if (url === '/api/encounters/revise-prescription') {
      const result = await reviseDoctorPrescription('A', data.encounterId, data.revisedPrescription)
      return { data: { data: result } } as any
    }
    if (url === '/api/encounters/referral-revise') {
      const result = await reviseDoctorReferral('A', data.encounterId, data)
      return { data: { data: result } } as any
    }
    return { data: { data: {} } } as any
  })
})

describe('E2E Verification: Patient Appears in Destination Queues with Latest Indicators', () => {
  // Helper to create unique test patient
  async function createTestPatient(nameSuffix: string) {
    const uniqueNik = `3171${Math.floor(100000000000 + Math.random() * 900000000000)}`
    const [patient] = await db
      .insert(patients)
      .values({
        satusehatOrganization: 'A',
        nameText: `Pasien E2E ${nameSuffix}`,
        name: [{ text: `Pasien E2E ${nameSuffix}`, use: 'official' }],
        identifier: [{ system: 'https://fhir.kemkes.go.id/id/nik', use: 'official', value: uniqueNik }],
        nik: uniqueNik,
        birthDate: '1990-05-20',
      })
      .returning()
    return patient
  }

  // --------------------------------------------------------------------------
  // 1. TUJUAN FARMASI: Pasien Masuk Antrean Farmasi Terbaru (Pending)
  // --------------------------------------------------------------------------
  it('E2E Farmasi Queue: patient appears in pharmacy queue with latest queue number and pending status', async () => {
    const patient = await createTestPatient('Farmasi')

    // Create initial ambulatory encounter in Poli Umum
    const enc = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Demam tinggi dan sakit tenggorokan',
    })

    const encounterItem: EncounterItem = {
      ...enc,
      createdAt: enc.createdAt.toISOString(),
      updatedAt: enc.updatedAt.toISOString(),
      periodStart: enc.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // Doctor confirms prescription & executes to pharmacy
    const assessmentResult = await toolKirimResepFarmasi({
      encounter: encounterItem,
      prescription: 'Paracetamol 500mg 3x1 tablet\nAmoxicillin 500mg 3x1 tablet',
      diagnosis: 'Faringitis Akut',
      diagnosisCode: 'J02.9',
      vitalSigns: { sistole: 120, diastole: 80, heartRate: 84, temperature: 38.0, respiratoryRate: 18 },
    })

    expect(assessmentResult.encounter.actionType).toBe('resep_obat')

    // VERIFICATION: Check Pharmacy Queue
    const pharmacyQueue = await listEncounters('A', {
      pharmacyQueue: true,
    })

    expect(pharmacyQueue.length).toBeGreaterThan(0)
    
    // Find the specific encounter in pharmacy queue
    const queuedPatient = pharmacyQueue.find((q) => q.id === enc.id)
    expect(queuedPatient).toBeDefined()
    expect(queuedPatient?.patientName).toBe(patient.nameText)
    expect(queuedPatient?.pharmacyStatus).toBe('pending')
    expect(queuedPatient?.pharmacyQueueNumber).toBeDefined()
    expect(queuedPatient?.prescription).toContain('Paracetamol')
    expect(queuedPatient?.prescription).toContain('Amoxicillin')

    // Verify queue number exists
    expect(queuedPatient?.pharmacyQueueNumber).toBeTruthy()
  }, 30000)

  // --------------------------------------------------------------------------
  // 2. TUJUAN RUJUKAN INTERNAL: Pasien Masuk Antrean Poli Tujuan Otomatis
  // --------------------------------------------------------------------------
  it('E2E Rujukan Internal Queue: patient appears in target poliklinik queue with new queue ticket', async () => {
    const patient = await createTestPatient('Rujukan Internal')

    const encOrigin = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Nyeri dada menjalar ke lengan kiri',
    })

    const encounterItem: EncounterItem = {
      ...encOrigin,
      createdAt: encOrigin.createdAt.toISOString(),
      updatedAt: encOrigin.updatedAt.toISOString(),
      periodStart: encOrigin.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // Doctor refers internally to POLI-PENYAKIT-DALAM
    const referralRes = await toolRujukanInternal({
      encounter: encounterItem,
      targetPoli: 'POLI-PENYAKIT-DALAM',
      referralReason: 'Konsul dugaan Sindrom Koroner Akut / Angina Pektoris',
      diagnosis: 'Angina Pektoris Tidak Stabil',
      diagnosisCode: 'I20.0',
    })

    // 1. Origin encounter must be finalized with rujukan_internal
    expect(referralRes.encounter.actionType).toBe('rujukan_internal')
    expect(referralRes.encounter.status).toBe('finished')

    // 2. VERIFICATION: Query Target Poliklinik (POLI-PENYAKIT-DALAM) Queue
    const targetPoliQueue = await listEncounters('A', {
      locationIdentifier: 'POLI-PENYAKIT-DALAM',
      status: 'arrived',
    })

    expect(targetPoliQueue.length).toBeGreaterThan(0)

    // Patient must be in target poliklinik queue with active ticket
    const referredPatient = targetPoliQueue.find((p) => p.patientId === patient.id)
    expect(referredPatient).toBeDefined()
    expect(referredPatient?.locationIdentifier).toBe('POLI-PENYAKIT-DALAM')
    expect(referredPatient?.queueNumber).toBeDefined()
    expect(referredPatient?.complaint).toContain('Sindrom Koroner Akut')
  }, 30000)

  // --------------------------------------------------------------------------
  // 3. TUJUAN RUJUKAN EKSTERNAL: Muncul di Incoming Referrals RS Tujuan
  // --------------------------------------------------------------------------
  it('E2E Rujukan Eksternal Queue: referral appears in destination hospital incoming referrals queue', async () => {
    const patient = await createTestPatient('Rujukan Eksternal')

    const encOrigin = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Benjolan tiroid membesar cepat curiga keganasan',
    })

    const encounterItem: EncounterItem = {
      ...encOrigin,
      createdAt: encOrigin.createdAt.toISOString(),
      updatedAt: encOrigin.updatedAt.toISOString(),
      periodStart: encOrigin.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // Doctor refers externally to RS B (Fasilitas Rujukan)
    const refRes = await toolRujukanEksternal({
      encounter: encounterItem,
      targetHospital: 'RS B (Fasilitas Rujukan)',
      targetPoli: 'POLI-BEDAH',
      referralReason: 'Perlu biopsi FNAB dan tindakan onkologi bedah',
      diagnosis: 'Neoplasma Tiroid',
      diagnosisCode: 'D44.0',
    })

    expect(refRes.encounter.actionType).toBe('rujukan_eksternal')

    // VERIFICATION: Check Destination Hospital B incoming referrals queue
    const incomingReferrals = await listEncounters('B', {
      incomingReferrals: true,
      referralStatus: 'pending',
    })

    expect(incomingReferrals.length).toBeGreaterThan(0)
    const foundReferral = incomingReferrals.find((r) => r.id === encOrigin.id)
    expect(foundReferral).toBeDefined()
    expect(foundReferral?.referralStatus).toBe('pending')
    expect(foundReferral?.referralReason).toContain('biopsi FNAB')

    // Target hospital accepts referral
    const acceptedResult = await acceptIncomingReferral('B', encOrigin.id)
    expect(acceptedResult.originalEncounter.referralStatus).toBe('accepted')
    expect(acceptedResult.newEncounter.locationIdentifier).toBe('POLI-BEDAH')
    expect(acceptedResult.newEncounter.queueNumber).toBeDefined()
  }, 30000)

  // --------------------------------------------------------------------------
  // 4. TUJUAN RAWAT INAP (RANAP): Pasien Masuk Daftar Bangsal Inpatient Aktif
  // --------------------------------------------------------------------------
  it('E2E Rawat Inap Queue: patient admitted and appears in active inpatient ward list', async () => {
    const patient = await createTestPatient('Rawat Inap')

    const clinicEnc = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'DHF Grade II trombositopenia 35.000',
    })

    const encounterItem: EncounterItem = {
      ...clinicEnc,
      createdAt: clinicEnc.createdAt.toISOString(),
      updatedAt: clinicEnc.updatedAt.toISOString(),
      periodStart: clinicEnc.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // Doctor admits patient to Ruang Melati
    const ranapResult = await toolKirimRawatInap({
      encounter: encounterItem,
      ward: 'Ruang Melati',
      room: 'Bed 205',
      diagnosis: 'Demam Berdarah Dengue Derajat II',
      diagnosisCode: 'A91',
      notes: 'Resusitasi cairan kristaloid 1500cc/24jam',
    })

    expect(ranapResult.encounter.actionType).toBe('rawat_inap')
    expect(ranapResult.inpatientEncounter).toBeDefined()

    // VERIFICATION: Query Inpatient Ward List
    const activeInpatients = await listEncounters('A', {
      encounterType: 'inpatient',
      ward: 'Ruang Melati',
      status: 'in-progress',
    })

    expect(activeInpatients.length).toBeGreaterThan(0)

    const admittedPatient = activeInpatients.find(
      (inp) => inp.id === ranapResult.inpatientEncounter?.id,
    )
    expect(admittedPatient).toBeDefined()
    expect(admittedPatient?.patientName).toBe(patient.nameText)
    expect(admittedPatient?.ward).toBe('Ruang Melati')
    expect(admittedPatient?.status).toBe('in-progress')
  }, 30000)
})

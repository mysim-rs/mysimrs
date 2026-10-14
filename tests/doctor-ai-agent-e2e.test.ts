import { describe, expect, test, spyOn, beforeAll } from 'bun:test'
import axios from 'axios'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import {
  toolQueryIcd10,
  toolKirimResepFarmasi,
  toolRujukanInternal,
  toolRujukanEksternal,
  toolKirimRawatInap,
  toolSelesaikanPasien,
  toolRevisiResepFarmasi,
  toolRevisiRujukan,
} from '#/components/screens/byok/tools/doctor-agent-tools'
import {
  createEncounter,
  submitDoctorAssessment,
  reportPharmacyIssue,
  reviseDoctorPrescription,
  preparePharmacyMedication,
  completePharmacyDispense,
  rejectIncomingReferral,
  acceptIncomingReferral,
  reviseDoctorReferral,
  dischargeInpatient,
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

describe('Doctor AI Agent Harness: Complete E2E Lifecycle Workflows', () => {
  // --------------------------------------------------------------------------
  // 1. E2E FARMASI: Resep -> Issue Apotek -> AI Revisi -> Siapkan -> Serahkan
  // --------------------------------------------------------------------------
  test('E2E Farmasi Workflow: AI prescribe -> Pharmacy stock issue -> Doctor AI revise -> Pharmacy prepare & dispense', async () => {
    // 1. Create Patient & Outpatient Encounter
    let [patient] = await db.select().from(patients).limit(1)
    if (!patient) {
      ;[patient] = await db
        .insert(patients)
        .values({
          satusehatOrganization: 'A',
          nameText: 'Pasien E2E Farmasi',
          name: [{ text: 'Pasien E2E Farmasi', use: 'official' }],
          identifier: [{ system: 'https://fhir.kemkes.go.id/id/nik', use: 'official', value: '3171018888880001' }],
          nik: '3171018888880001',
          birthDate: '1988-03-15',
        })
        .returning()
    }

    const enc = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Demam dan radang amandel akut',
    })

    const encounterItem: EncounterItem = {
      ...enc,
      createdAt: enc.createdAt.toISOString(),
      updatedAt: enc.updatedAt.toISOString(),
      periodStart: enc.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // 2. Doctor consults via AI Agent -> Dynamic ICD-10 Search
    const matchedIcd = toolQueryIcd10('radang amandel tonsilitis', 3)
    expect(matchedIcd.length).toBeGreaterThan(0)
    const diagnosisCode = matchedIcd[0].code
    const diagnosisName = matchedIcd[0].nameId

    // 3. Doctor orders prescription via AI Connector Tool
    const assessmentRes = await toolKirimResepFarmasi({
      encounter: encounterItem,
      prescription: 'Amoxicillin 500mg 3x1 tablet (habiskan)\nParacetamol 500mg 3x1 tablet prn',
      diagnosis: diagnosisName,
      diagnosisCode: diagnosisCode,
      vitalSigns: { sistole: 120, diastole: 80, heartRate: 84, temperature: 38.2, respiratoryRate: 18 },
    })

    expect(assessmentRes.encounter.actionType).toBe('resep_obat')
    expect(assessmentRes.encounter.pharmacyStatus).toBe('pending')
    expect(assessmentRes.encounter.pharmacyQueueNumber).toBeDefined()

    // 4. Pharmacist reports Out of Stock Issue (Amoxicillin kosong)
    const issueReport = await reportPharmacyIssue(
      'A',
      enc.id,
      'Stok Amoxicillin 500mg habis di depo farmasi, mohon diganti dengan Cefixime 100mg.',
    )
    expect(issueReport.pharmacyStatus).toBe('issue')
    expect(issueReport.pharmacyIssueMessage).toContain('habis')

    // 5. Doctor AI Agent receives issue and Doctor revises via tool
    const reviseRes = await toolRevisiResepFarmasi({
      encounterId: enc.id,
      patientName: patient.nameText,
      revisedPrescription: 'Cefixime 100mg 2x1 tablet (pengganti amox)\nParacetamol 500mg 3x1 tablet',
    })

    expect(reviseRes.pharmacyStatus).toBe('revised')
    expect(reviseRes.prescription).toContain('Cefixime')

    // 6. Pharmacist prepares medication (Tahap 1)
    const preparedRes = await preparePharmacyMedication('A', enc.id)
    expect(preparedRes.pharmacyStatus).toBe('prepared')
    expect(preparedRes.pharmacyPreparedAt).toBeDefined()

    // 7. Pharmacist dispenses medication to patient (Tahap 2 & Selesai)
    const dispenseRes = await completePharmacyDispense('A', enc.id)
    expect(dispenseRes.pharmacyStatus).toBe('completed')
    expect(dispenseRes.pharmacyDispensedAt).toBeDefined()
  }, 45000)

  // --------------------------------------------------------------------------
  // 2. E2E RUJUKAN INTERNAL: Konsul Antar-Poli
  // --------------------------------------------------------------------------
  test('E2E Rujukan Internal Workflow: Poli Umum -> AI Referral -> Poli Penyakit Dalam automatic queue', async () => {
    let [patient] = await db.select().from(patients).limit(1)

    const encOrigin = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Gula darah sewaktu 320 mg/dl sering haus',
    })

    const encounterItem: EncounterItem = {
      ...encOrigin,
      createdAt: encOrigin.createdAt.toISOString(),
      updatedAt: encOrigin.updatedAt.toISOString(),
      periodStart: encOrigin.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // Doctor issues internal referral via AI tool
    const referralRes = await toolRujukanInternal({
      encounter: encounterItem,
      targetPoli: 'POLI-PENYAKIT-DALAM',
      referralReason: 'Curiga Diabetes Mellitus Tipe 2 tidak terkontrol',
      diagnosis: 'Diabetes Mellitus Tipe 2',
      diagnosisCode: 'E11.9',
    })

    expect(referralRes.encounter.actionType).toBe('rujukan_internal')
    expect(referralRes.encounter.status).toBe('finished')
    expect(referralRes.encounter.actionDetails?.targetPoli).toBe('POLI-PENYAKIT-DALAM')

    // Verify new encounter created for target poli
    const targetEncounters = await db
      .select()
      .from(encounters)
      .where(eq(encounters.locationIdentifier, 'POLI-PENYAKIT-DALAM'))
    expect(targetEncounters.length).toBeGreaterThan(0)
  }, 45000)

  // --------------------------------------------------------------------------
  // 3. E2E RUJUKAN EKSTERNAL: Rujuk ke RS Lain -> Tolak -> AI Revisi -> Terima
  // --------------------------------------------------------------------------
  test('E2E Rujukan Eksternal Workflow: Refer to RS B -> RS B reject -> AI revise referral -> Accepted', async () => {
    let [patient] = await db.select().from(patients).limit(1)

    const encOrigin = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Nyeri perut kanan bawah curiga appendisitis',
    })

    const encounterItem: EncounterItem = {
      ...encOrigin,
      createdAt: encOrigin.createdAt.toISOString(),
      updatedAt: encOrigin.updatedAt.toISOString(),
      periodStart: encOrigin.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // 1. Doctor initiates external referral via AI Tool
    const refRes = await toolRujukanEksternal({
      encounter: encounterItem,
      targetHospital: 'RS B (Fasilitas Rujukan)',
      targetPoli: 'POLI-BEDAH',
      referralReason: 'Perlu laparoskopi appendectomy cito',
      diagnosis: 'Apendisitis Akut',
      diagnosisCode: 'K35.8',
    })

    expect(refRes.encounter.actionType).toBe('rujukan_eksternal')
    expect(refRes.encounter.referralStatus).toBe('pending')

    // 2. Receiving Hospital rejects due to full surgical schedule
    const rejectedRes = await rejectIncomingReferral(
      'B',
      encOrigin.id,
      'Kapasitas kamar bedah penuh hari ini. Mohon alihkan faskes atau tunda jadwal.',
    )
    expect(rejectedRes.referralStatus).toBe('rejected')
    expect(rejectedRes.referralRejectionReason).toContain('Kapasitas kamar bedah penuh')

    // 3. Doctor AI Agent detects rejection and Doctor revises target hospital
    const revisedRefRes = await toolRevisiRujukan({
      encounterId: encOrigin.id,
      patientName: patient.nameText,
      targetHospital: 'RSUP Dr. Sardjito',
      targetPoli: 'POLI-BEDAH',
      schedule: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      referralReason: 'Dialihkan ke RSUP Dr. Sardjito karena kapasitas RS B penuh',
    })

    expect(revisedRefRes.referralStatus).toBe('pending')
    expect(revisedRefRes.referralTargetHospital).toBe('RSUP Dr. Sardjito')

    // 4. Target Hospital accepts revised referral
    const acceptedRes = await acceptIncomingReferral('B', encOrigin.id)
    expect(acceptedRes.originalEncounter.referralStatus).toBe('accepted')
    expect(acceptedRes.newEncounter).toBeDefined()
  }, 45000)

  // --------------------------------------------------------------------------
  // 4. E2E RAWAT INAP (RANAP): Rawat Jalan -> AI Ranap -> Bangsal -> Discharge
  // --------------------------------------------------------------------------
  test('E2E Rawat Inap (Ranap) Workflow: Clinic admission -> Inpatient ward -> Inpatient discharge', async () => {
    let [patient] = await db.select().from(patients).limit(1)

    const clinicEnc = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Demam tinggi 4 hari, mimisan dan trombosit 45.000',
    })

    const encounterItem: EncounterItem = {
      ...clinicEnc,
      createdAt: clinicEnc.createdAt.toISOString(),
      updatedAt: clinicEnc.updatedAt.toISOString(),
      periodStart: clinicEnc.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // 1. Doctor admits patient to inpatient ward via AI Connector Tool
    const ranapRes = await toolKirimRawatInap({
      encounter: encounterItem,
      ward: 'Ruang Melati',
      room: 'Bed 102',
      diagnosis: 'Demam Berdarah Dengue Derajat II',
      diagnosisCode: 'A91',
      notes: 'Indikasi rawat inap segera: resusitasi cairan kristaloid dan monitor Ht/Trombosit tiap 6 jam',
    })

    expect(ranapRes.encounter.actionType).toBe('rawat_inap')
    expect(ranapRes.encounter.status).toBe('finished') // Outpatient finished
    expect(ranapRes.inpatientEncounter).toBeDefined()
    expect(ranapRes.inpatientEncounter?.encounterType).toBe('inpatient')
    expect(ranapRes.inpatientEncounter?.ward).toBe('Ruang Melati')
    expect(ranapRes.inpatientEncounter?.status).toBe('in-progress')

    const inpatientId = ranapRes.inpatientEncounter!.id

    // 2. Patient recovers and Doctor discharges patient from Inpatient ward
    const dischargeRes = await dischargeInpatient('A', inpatientId)
    expect(dischargeRes.encounterType).toBe('inpatient')
    expect(dischargeRes.status).toBe('finished')
    expect(dischargeRes.periodEnd).toBeDefined()
  }, 45000)

  // --------------------------------------------------------------------------
  // 5. E2E SELESAI RAWAT JALAN: Pemeriksaan Normal Selesai
  // --------------------------------------------------------------------------
  test('E2E Routine Discharge: Outpatient consultation finished without referral/prescriptions', async () => {
    let [patient] = await db.select().from(patients).limit(1)

    const enc = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Kontrol rutin tekanan darah bulanan',
    })

    const encounterItem: EncounterItem = {
      ...enc,
      createdAt: enc.createdAt.toISOString(),
      updatedAt: enc.updatedAt.toISOString(),
      periodStart: enc.periodStart.toISOString(),
      periodEnd: null,
    } as any

    const doneRes = await toolSelesaikanPasien({
      encounter: encounterItem,
      diagnosis: 'Pemeriksaan Kesehatan Umum Rutin',
      diagnosisCode: 'Z00.0',
      notes: 'Tekanan darah terkontrol baik 120/80 mmHg. Edukasi gizi seimbang.',
      vitalSigns: { sistole: 120, diastole: 80, heartRate: 76, temperature: 36.5, respiratoryRate: 16 },
    })

    expect(doneRes.encounter.status).toBe('finished')
    expect(doneRes.encounter.actionType).toBe('none')
    expect(doneRes.encounter.periodEnd).toBeDefined()
  }, 45000)
})

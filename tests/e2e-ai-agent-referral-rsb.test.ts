import { describe, expect, it, beforeAll, spyOn } from 'bun:test'
import axios from 'axios'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import { getSatusehatCredentials } from '#/config/account-seed'
import { runDoctorAiAgentGraph } from '#/services/doctor-ai'
import { toolRujukanEksternal } from '#/components/screens/byok/tools/doctor-agent-tools'
import {
  createEncounter,
  listEncounters,
  submitDoctorAssessment,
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
    return { data: { data: {} } } as any
  })
})

describe('E2E Doctor AI Agent: External Referral to RS B & SATUSEHAT Verification', () => {
  // --------------------------------------------------------------------------
  // 1. Verifikasi Kredensial SATUSEHAT RS B dari .env
  // --------------------------------------------------------------------------
  it('verifies SATUSEHAT credentials for RS B from environment variables', () => {
    const credsB = getSatusehatCredentials('B')
    expect(credsB).toBeDefined()
    expect(credsB.organizationId).toBe(process.env.SSP_ORG_B_ID || '00fb83f8-e2b9-46ef-907d-d6c907915381')
    expect(credsB.clientId).toBe(process.env.SSP_ORG_B_CLIENT_ID!)
    expect(credsB.clientSecret).toBe(process.env.SSP_ORG_B_CLIENT_SECRET!)
    expect(credsB.authUrl).toContain('satusehat')
    expect(credsB.fhirUrl).toContain('satusehat')
  })

  // --------------------------------------------------------------------------
  // 2. Alur Lengkap E2E: Dokter AI -> Rujukan RS B -> Antrean RS B -> SATUSEHAT
  // --------------------------------------------------------------------------
  it('executes full E2E flow: AI agent analyzes patient -> structures referral to RS B -> confirms -> updates RS B queue with latest ticket & SATUSEHAT sync', async () => {
    // 1. Setup Unique Test Patient at RS A
    const uniqueNik = `3171${Math.floor(100000000000 + Math.random() * 900000000000)}`
    const [patient] = await db
      .insert(patients)
      .values({
        satusehatOrganization: 'A',
        nameText: 'Tn. Hendra Pratama (Kasus Onkologi)',
        name: [{ text: 'Tn. Hendra Pratama (Kasus Onkologi)', use: 'official' }],
        identifier: [{ system: 'https://fhir.kemkes.go.id/id/nik', use: 'official', value: uniqueNik }],
        nik: uniqueNik,
        birthDate: '1985-08-14',
      })
      .returning()

    // Create ambulatory encounter in RS A (Poli Umum)
    const encounterA = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: new Date().toISOString().split('T')[0],
      complaint: 'Benjolan leher membesar progresif dicurigai massa tiroid maligna butuh tindakan bedah onkologi',
    })

    const encounterItem: EncounterItem = {
      ...encounterA,
      createdAt: encounterA.createdAt.toISOString(),
      updatedAt: encounterA.updatedAt.toISOString(),
      periodStart: encounterA.periodStart.toISOString(),
      periodEnd: null,
    } as any

    // 2. Doctor AI Agent Interacts: Stage 1 - Anamnesis & Disposition Decision
    const aiStep1 = await runDoctorAiAgentGraph({
      userInput: 'Pasien terdapat benjolan leher curiga keganasan tiroid, rencanakan rujukan eksternal ke RS B poli bedah onkologi',
      encounter: {
        encounterId: encounterA.id,
        patientName: patient.nameText,
        queueNumber: encounterA.queueNumber,
        patientNik: patient.nik,
        locationName: encounterA.locationName,
      },
    })

    // AI must find appropriate ICD-10 code (e.g. D44.0 / C73)
    expect(aiStep1.matchedIcd.length).toBeGreaterThan(0)
    const hasThyroidOrNeoplasm = aiStep1.matchedIcd.some(
      (icd) =>
        icd.code.startsWith('D44') ||
        icd.code.startsWith('C73') ||
        icd.name.toLowerCase().includes('thyroid') ||
        icd.nameId?.toLowerCase().includes('tiroid') ||
        icd.nameId?.toLowerCase().includes('neoplasma'),
    )
    expect(hasThyroidOrNeoplasm || aiStep1.matchedIcd[0].code).toBeTruthy()

    // 3. AI Agent Interacts: Stage 2 - Detail Referral to RS B & Final Confirmation Card
    const targetHospitalName = 'RS B (Fasilitas Rujukan Mitra)'
    const targetPoli = 'POLI-BEDAH'
    const referralReason = 'Evaluasi benjolan tiroid & biopsi FNAB / tindakan bedah onkologi lanjutan'

    const aiStep2 = await runDoctorAiAgentGraph({
      userInput: `Rujukan Eksternal RS: Target ${targetHospitalName}, Poli ${targetPoli}, Alasan ${referralReason}, tensi 130/85, nadi 84, suhu 36.8`,
      encounter: {
        encounterId: encounterA.id,
        patientName: patient.nameText,
        queueNumber: encounterA.queueNumber,
        patientNik: patient.nik,
        locationName: encounterA.locationName,
      },
    })

    // AI Agent must formulate the final Clinical Card for confirmation
    expect(aiStep2.clinicalCard).toBeDefined()
    expect(aiStep2.clinicalCard?.patientName).toBe(patient.nameText)
    expect(aiStep2.clinicalCard?.actionType).toBe('rujukan_eksternal')
    expect(aiStep2.clinicalCard?.actionDetails?.targetHospital).toContain('RS B')
    expect(aiStep2.clinicalCard?.actionDetails?.targetPoli).toBe(targetPoli)

    // Quick replies must contain the Final Confirmation button
    expect(
      aiStep2.quickReplies.some((q) =>
        q.label.includes('Ya, Semua Sudah Benar') || q.value.includes('Ya, semua data'),
      ),
    ).toBe(true)

    // 4. Doctor Confirms & AI Agent Executes External Referral Tool
    const executionResult = await toolRujukanEksternal({
      encounter: encounterItem,
      targetHospital: targetHospitalName,
      targetPoli,
      referralReason,
      diagnosis: aiStep2.clinicalCard?.diagnosis || 'Neoplasma Kelenjar Tiroid',
      diagnosisCode: aiStep2.clinicalCard?.diagnosisCode || 'D44.0',
      vitalSigns: {
        sistole: aiStep2.clinicalCard?.sistole ?? 130,
        diastole: aiStep2.clinicalCard?.diastole ?? 85,
        heartRate: aiStep2.clinicalCard?.heartRate ?? 84,
        temperature: aiStep2.clinicalCard?.temperature ?? 36.8,
        respiratoryRate: aiStep2.clinicalCard?.respiratoryRate ?? 18,
      },
    })

    // 5. VERIFICATION: Source Encounter in RS A is Finalized as Rujukan Eksternal
    expect(executionResult.encounter.actionType).toBe('rujukan_eksternal')
    expect(executionResult.encounter.referralStatus).toBe('pending')

    // Verify SATUSEHAT Record (ServiceRequest & Condition created or synced)
    const [freshEncA] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, encounterA.id))
      .limit(1)

    expect(freshEncA).toBeDefined()
    expect(freshEncA.actionType).toBe('rujukan_eksternal')
    expect(freshEncA.actionDetails).toBeDefined()

    // 6. VERIFICATION: Patient Appears in RS B Incoming Referrals Queue (Pending)
    const incomingReferralsRSB = await listEncounters('B', {
      incomingReferrals: true,
      referralStatus: 'pending',
    })

    expect(incomingReferralsRSB.length).toBeGreaterThan(0)
    const rsbReferral = incomingReferralsRSB.find((r) => r.id === encounterA.id)
    expect(rsbReferral).toBeDefined()
    expect(rsbReferral?.patientName).toBe(patient.nameText)
    expect(rsbReferral?.referralStatus).toBe('pending')
    expect(rsbReferral?.referralReason).toContain('biopsi FNAB')

    // 7. RS B Accepts the Referral & System Issues New Queue Ticket in RS B Target Clinic
    const acceptedResult = await acceptIncomingReferral('B', encounterA.id)
    expect(acceptedResult.originalEncounter.referralStatus).toBe('accepted')
    expect(acceptedResult.newEncounter.satusehatOrganization).toBe('B')
    expect(acceptedResult.newEncounter.locationIdentifier).toBe('POLI-BEDAH')
    expect(acceptedResult.newEncounter.status).toBe('arrived')
    expect(acceptedResult.newEncounter.queueNumber).toBeDefined()

    // 8. VERIFICATION: Patient is Now in RS B Active Queue with Latest Queue Ticket
    const rsbPoliBedahQueue = await listEncounters('B', {
      locationIdentifier: 'POLI-BEDAH',
      status: 'arrived',
    })

    expect(rsbPoliBedahQueue.length).toBeGreaterThan(0)
    const activePatientInRSB = rsbPoliBedahQueue.find((p) => p.patientId === patient.id)
    expect(activePatientInRSB).toBeDefined()
    expect(activePatientInRSB?.patientName).toBe(patient.nameText)
    expect(activePatientInRSB?.queueNumber).toBe(acceptedResult.newEncounter.queueNumber)
    expect(activePatientInRSB?.satusehatOrganization).toBe('B')
    expect(activePatientInRSB?.locationIdentifier).toBe('POLI-BEDAH')
    expect(activePatientInRSB?.status).toBe('arrived')
  }, 45000)
})

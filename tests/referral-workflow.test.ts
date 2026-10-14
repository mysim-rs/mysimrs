import { describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import {
  acceptIncomingReferral,
  createEncounter,
  listEncounters,
  rejectIncomingReferral,
  reviseDoctorReferral,
  submitDoctorAssessment,
  updateEncounterStatus,
} from '@/services/encounter.service'

describe('Internal & External Referral Workflow (Rujukan Pasien)', () => {
  test('handles Rujukan Internal: doctor refers patient to another poli within same hospital -> automatic queue creation in target poli', async () => {
    // 1. Get test patient
    const [patient] = await db
      .select()
      .from(patients)
      .where(eq(patients.satusehatOrganization, 'A'))
      .limit(1)

    expect(patient).toBeDefined()

    // 2. Patient arrives at Poli Umum in RS A
    const todayStr = new Date().toISOString().split('T')[0]
    const sourceEncounter = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: todayStr,
      complaint: 'Nyeri dada dan riwayat hipertensi',
    })

    expect(sourceEncounter.status).toBe('planned')
    await updateEncounterStatus('A', sourceEncounter.id, 'arrived')
    // 3. Doctor performs examination and submits Rujukan Internal to Poli Penyakit Dalam
    const examResult = await submitDoctorAssessment('A', {
      encounterId: sourceEncounter.id,
      assessment: {
        sistole: 140,
        diastole: 95,
        heartRate: 88,
        temperature: 36.8,
        respiratoryRate: 20,
        diagnosis: 'Hipertensi Esensial Primer (Essential Primary Hypertension)',
        diagnosisCode: 'I10',
        notes: 'Perlu konsultasi spesialis penyakit dalam untuk penyesuaian terapi antihipertensi',
      },
      actionType: 'rujukan_internal',
      actionDetails: {
        targetPoli: 'POLI-PENYAKIT-DALAM',
        referralReason: 'Evaluasi lanjutan fungsi jantung & terapi kombinasi antihipertensi',
      },
    })

    expect(examResult.encounter.status).toBe('finished')
    expect(examResult.encounter.actionType).toBe('rujukan_internal')
    expect(examResult.encounter.referralType).toBe('internal')
    expect(examResult.encounter.referralStatus).toBe('accepted')
    expect(examResult.encounter.referralTargetLocation).toBe('POLI-PENYAKIT-DALAM')
    expect(examResult.encounter.referralAcceptedEncounterId).toBeDefined()

    // 4. Verify target Poli Penyakit Dalam now has active arrived queue for this patient
    const targetPoliQueue = await listEncounters('A', {
      locationIdentifier: 'POLI-PENYAKIT-DALAM',
      status: 'arrived',
    })

    const internalQueueItem = targetPoliQueue.find(
      (e) => e.patientId === patient.id && e.id === examResult.encounter.referralAcceptedEncounterId,
    )
    expect(internalQueueItem).toBeDefined()
    expect(internalQueueItem?.complaint).toContain('Pindah dari Poliklinik Umum')
    expect(internalQueueItem?.locationIdentifier).toBe('POLI-PENYAKIT-DALAM')
  }, 20000)

  test('handles Rujukan Eksternal: doctor refers to RS B -> RS B receives -> reject with reason -> doctor revise -> RS B accepts -> automatic queue in RS B', async () => {
    // 1. Get test patient
    const [patient] = await db
      .select()
      .from(patients)
      .where(eq(patients.satusehatOrganization, 'A'))
      .limit(1)

    expect(patient).toBeDefined()

    // 2. Patient arrives at Poli Umum in RS A
    const todayStr2 = new Date().toISOString().split('T')[0]
    const sourceEncounter = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: todayStr2,
      complaint: 'Sesak napas dan batuk kronis berat',
    })

    expect(sourceEncounter.status).toBe('planned')
    await updateEncounterStatus('A', sourceEncounter.id, 'arrived')
    // 3. Doctor performs assessment and submits Rujukan Eksternal to RS B
    const examResult = await submitDoctorAssessment('A', {
      encounterId: sourceEncounter.id,
      assessment: {
        sistole: 130,
        diastole: 85,
        heartRate: 90,
        temperature: 37.2,
        respiratoryRate: 24,
        diagnosis: 'Bronkitis Kronis Eksaserbasi Akut (Chronic Bronchitis)',
        diagnosisCode: 'J42',
        notes: 'Perlu pemeriksaan spirometri dan fasilitas paru tingkat lanjut di RS B',
      },
      actionType: 'rujukan_eksternal',
      actionDetails: {
        targetHospital: 'RS B (Fasilitas Rujukan)',
        targetPoli: 'POLI-PENYAKIT-DALAM',
        schedule: '2026-09-20',
        referralReason: 'Fasilitas spirometri tidak tersedia di RS A, butuh evaluasi subspesialis paru',
      },
    })

    expect(examResult.encounter.actionType).toBe('rujukan_eksternal')
    expect(examResult.encounter.referralType).toBe('eksternal')
    expect(examResult.encounter.referralStatus).toBe('pending')
    expect(examResult.encounter.referralTargetHospital).toBe('B')

    // 4. RS B Administrasi sees incoming referral in Rujukan list
    const incomingList = await listEncounters('B', {
      incomingReferrals: true,
    })
    const incomingItem = incomingList.find((e) => e.id === sourceEncounter.id)
    expect(incomingItem).toBeDefined()
    expect(incomingItem?.referralStatus).toBe('pending')
    expect(incomingItem?.referralReason).toContain('Fasilitas spirometri')

    // 5. RS B rejects referral due to full capacity on scheduled date
    const rejectionReason = 'Kapasitas poli spesialis penuh pada tanggal 2026-09-20. Mohon jadwalkan ulang ke tanggal 2026-09-22.'
    const rejectedReferral = await rejectIncomingReferral('B', sourceEncounter.id, rejectionReason)

    expect(rejectedReferral.referralStatus).toBe('rejected')
    expect(rejectedReferral.referralRejectionReason).toBe(rejectionReason)

    // 6. Doctor in RS A sees rejection status and reason in queue
    const doctorQueueRS_A = await listEncounters('A', {
      locationIdentifier: 'POLI-UMUM',
    })
    const doctorItemRejected = doctorQueueRS_A.find((e) => e.id === sourceEncounter.id)
    expect(doctorItemRejected?.referralStatus).toBe('rejected')
    expect(doctorItemRejected?.referralRejectionReason).toBe(rejectionReason)

    // 7. Doctor in RS A revises referral with updated schedule
    const revisedReferral = await reviseDoctorReferral('A', sourceEncounter.id, {
      targetHospital: 'RS B (Fasilitas Rujukan)',
      targetPoli: 'POLI-PENYAKIT-DALAM',
      schedule: '2026-09-22',
      referralReason: 'Jadwal disesuaikan ke tanggal 22 September 2026 sesuai arahan RS B',
    })

    expect(revisedReferral.referralStatus).toBe('pending')
    expect(revisedReferral.referralSchedule).toBe('2026-09-22')
    expect(revisedReferral.referralRejectionReason).toBeNull()

    // 8. RS B Administrator reviews revised referral and ACCEPTS it
    const acceptResult = await acceptIncomingReferral('B', sourceEncounter.id, '2026-09-22')

    expect(acceptResult.originalEncounter.referralStatus).toBe('accepted')
    expect(acceptResult.newEncounter).toBeDefined()
    expect(acceptResult.newEncounter.satusehatOrganization).toBe('B')
    expect(acceptResult.newEncounter.locationIdentifier).toBe('POLI-PENYAKIT-DALAM')
    expect(acceptResult.newEncounter.status).toBe('arrived')

    // 9. Verify RS B Poli Penyakit Dalam active queue has the accepted patient
    const rsB_PoliQueue = await listEncounters('B', {
      locationIdentifier: 'POLI-PENYAKIT-DALAM',
    })
    const patientInRS_B = rsB_PoliQueue.find((e) => e.id === acceptResult.newEncounter.id)
    expect(patientInRS_B).toBeDefined()
    expect(patientInRS_B?.patientName).toBe(patient.nameText)
  }, 25000)
})

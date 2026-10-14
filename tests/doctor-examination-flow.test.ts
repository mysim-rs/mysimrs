import { describe, expect, test } from 'bun:test'
import {
  createEncounter,
  dischargeInpatient,
  getPatientEncountersHistory,
  listEncounters,
  submitDoctorAssessment,
  updateEncounterStatus,
} from '../src/services/encounter.service'
import { db } from '../src/db'
import { patients } from '../src/db/schema'
import { eq } from 'drizzle-orm'

describe('Doctor Examination Flow & SATUSEHAT Integration', () => {
  test('handles full cycle: outpatient assessment -> inpatient admission -> nurse discharge -> health history', async () => {
    // 1. Get test patient (Nopal)
    const [patient] = await db
      .select()
      .from(patients)
      .where(eq(patients.nik, '1221122112211221'))

    expect(patient).toBeDefined()
    expect(patient.satusehatId).toBe('P20396256578')

    // 2. Patient books appointment and arrives
    const todayStr = new Date().toISOString().split('T')[0]
    const outpatientEncounter = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: todayStr,
      complaint: 'Demam dan pusing 3 hari',
    })

    expect(outpatientEncounter.status).toBe('planned')
    await updateEncounterStatus('A', outpatientEncounter.id, 'arrived')
    // 3. Doctor submits assessment + orders Inpatient (Rawat Inap)
    const assessmentResult = await submitDoctorAssessment('A', {
      encounterId: outpatientEncounter.id,
      assessment: {
        sistole: 130,
        diastole: 85,
        heartRate: 88,
        temperature: 38.2,
        respiratoryRate: 20,
        diagnosis: 'Demam Dengue (Dengue Fever)',
        diagnosisCode: 'A90',
        notes: 'Pasien tampak lemah, hidrasi cukup, anjuran rawat inap ruang VIP.',
      },
      actionType: 'rawat_inap',
      actionDetails: {
        ward: 'VIP 1',
        room: 'Kamar 101',
      },
    })

    expect(assessmentResult.encounter.status).toBe('finished')
    expect(assessmentResult.encounter.actionType).toBe('rawat_inap')
    expect(assessmentResult.inpatientEncounter).toBeDefined()
    expect(assessmentResult.inpatientEncounter?.ward).toBe('VIP 1')
    expect(assessmentResult.inpatientEncounter?.status).toBe('in-progress')

    // 4. Nurse views active inpatient list for VIP 1
    const nurseInpatientList = await listEncounters('A', {
      encounterType: 'inpatient',
      ward: 'VIP 1',
      status: 'in-progress',
    })

    expect(
      nurseInpatientList.some(
        (e) => e.id === assessmentResult.inpatientEncounter?.id,
      ),
    ).toBe(true)

    // 5. Nurse discharges patient (Selesai Ranap)
    const discharged = await dischargeInpatient(
      'A',
      assessmentResult.inpatientEncounter!.id,
    )
    expect(discharged.status).toBe('finished')

    // 6. Check patient health history contains the examinations
    const patientHistory = await getPatientEncountersHistory('A', patient.id)
    expect(patientHistory.length).toBeGreaterThanOrEqual(2)
    expect(
      patientHistory.some(
        (h) => h.assessment?.diagnosis === 'Demam Dengue (Dengue Fever)',
      ),
    ).toBe(true)

    // 7. Verify doctor queue list returns finished encounter with demographics
    const doctorQueue = await listEncounters('A', {
      locationIdentifier: 'POLI-UMUM',
    })
    const finishedEncounterInList = doctorQueue.find(
      (e) => e.id === outpatientEncounter.id,
    )
    expect(finishedEncounterInList).toBeDefined()
    expect(finishedEncounterInList?.status).toBe('finished')
    expect(finishedEncounterInList?.patientBirthDate).toBeDefined()
  }, 15000)
})

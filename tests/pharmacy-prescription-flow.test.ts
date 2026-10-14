import { describe, expect, test } from 'bun:test'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import {
  completePharmacyDispense,
  createEncounter,
  listEncounters,
  preparePharmacyMedication,
  reportPharmacyIssue,
  reviseDoctorPrescription,
  submitDoctorAssessment,
  updateEncounterStatus,
} from '@/services/encounter.service'

describe('Pharmacy (Farmasi) Prescription & Issue Workflow', () => {
  test('handles full pharmacy cycle: prescription -> issue report -> doctor revision -> pharmacy prepare (stage 1) -> pharmacy dispense (stage 2) -> SATUSEHAT MedicationDispense', async () => {
    // 1. Get test patient
    const [patient] = await db
      .select()
      .from(patients)
      .where(eq(patients.satusehatOrganization, 'A'))
      .limit(1)

    expect(patient).toBeDefined()

    // 2. Doctor opens outpatient encounter
    const todayStr = new Date().toISOString().split('T')[0]
    const outpatient = await createEncounter('A', {
      patientId: patient.id,
      locationIdentifier: 'POLI-UMUM',
      bookingDate: todayStr,
      complaint: 'Demam dan radang tenggorokan',
    })

    expect(outpatient.status).toBe('planned')
    await updateEncounterStatus('A', outpatient.id, 'arrived')

    // 3. Doctor prescribes medication
    const doctorExam = await submitDoctorAssessment('A', {
      encounterId: outpatient.id,
      assessment: {
        sistole: 120,
        diastole: 80,
        heartRate: 82,
        temperature: 38.0,
        respiratoryRate: 18,
        diagnosis: 'Faringitis Akut (Acute Pharyngitis)',
        diagnosisCode: 'J02.9',
        notes: 'Diberikan antibiotik dan antipiretik',
      },
      actionType: 'resep_obat',
      actionDetails: {
        prescription: 'Amoxicillin 500mg 3x1 tablet\nParacetamol 500mg 3x1 tablet',
      },
    })

    expect(doctorExam.encounter.status).toBe('finished')
    expect(doctorExam.encounter.prescription).toContain('Amoxicillin')
    expect(doctorExam.encounter.pharmacyStatus).toBe('pending')
    expect(doctorExam.encounter.pharmacyQueueNumber).toBeDefined()
    expect(doctorExam.encounter.pharmacyQueueNumber).not.toContain('-R')

    // 4. Pharmacist sees prescription in pharmacy queue
    const pharmacyQueue = await listEncounters('A', {
      pharmacyQueue: true,
    })
    const queuedItem = pharmacyQueue.find((e) => e.id === outpatient.id)
    expect(queuedItem).toBeDefined()
    expect(queuedItem?.prescription).toContain('Amoxicillin')
    expect(queuedItem?.pharmacyStatus).toBe('pending')
    expect(queuedItem?.pharmacyQueueNumber).toBe(doctorExam.encounter.pharmacyQueueNumber)

    // 4b. Test Ranap (Rawat Inap) prescription gets -R suffix queue number
    const ranapExam = await submitDoctorAssessment('A', {
      encounterId: (
        await createEncounter('A', {
          patientId: patient.id,
          encounterType: 'inpatient',
          locationIdentifier: 'WARD-MELATI',
          complaint: 'Observasi DBD Rawat Inap',
        })
      ).id,
      assessment: {
        diagnosis: 'Dengue Fever',
      },
      actionType: 'rawat_inap',
      actionDetails: {
        ward: 'VIP 1',
        room: 'Kamar 102',
        prescription: 'Cairan Infus RL 20 tpm\nParacetamol infus 1000mg',
      },
    })
    expect(ranapExam.inpatientEncounter?.pharmacyQueueNumber).toBeDefined()
    expect(ranapExam.inpatientEncounter?.pharmacyQueueNumber).toContain('-R')

    // 5. Pharmacist reports issue (Obat Bermasalah)
    const issueReported = await reportPharmacyIssue(
      'A',
      outpatient.id,
      'Stok Amoxicillin 500mg habis di depo farmasi, mohon diganti dengan Cefixime 100mg.',
    )

    expect(issueReported.pharmacyStatus).toBe('issue')
    expect(issueReported.pharmacyIssueMessage).toContain('Stok Amoxicillin')

    // 6. Doctor sees flagged pharmacy issue in doctor queue
    const doctorQueueWithIssue = await listEncounters('A', {
      locationIdentifier: 'POLI-UMUM',
    })
    const doctorItemWithIssue = doctorQueueWithIssue.find(
      (e) => e.id === outpatient.id,
    )
    expect(doctorItemWithIssue?.pharmacyStatus).toBe('issue')
    expect(doctorItemWithIssue?.pharmacyIssueMessage).toBeDefined()

    // 7. Doctor revises prescription
    const revised = await reviseDoctorPrescription(
      'A',
      outpatient.id,
      'Cefixime 100mg 2x1 tablet (pengganti amoxicillin)\nParacetamol 500mg 3x1 tablet',
    )

    expect(revised.pharmacyStatus).toBe('revised')
    expect(revised.prescription).toContain('Cefixime')
    expect(revised.pharmacyIssueMessage).toBeNull()

    // 8. Stage 1 Verification: Pharmacist marks medication as prepared & ready for pickup
    const preparedMedication = await preparePharmacyMedication('A', outpatient.id)
    expect(preparedMedication.pharmacyStatus).toBe('prepared')
    expect(preparedMedication.pharmacyPreparedAt).toBeDefined()

    const pharmacyQueuePrepared = await listEncounters('A', {
      pharmacyQueue: true,
    })
    const queuedPrepared = pharmacyQueuePrepared.find((e) => e.id === outpatient.id)
    expect(queuedPrepared?.pharmacyStatus).toBe('prepared')
    expect(queuedPrepared?.pharmacyPreparedAt).toBeDefined()

    // 9. Stage 2 Verification: Pharmacist hands over medication & completes dispense (Selesai)
    const completedDispense = await completePharmacyDispense('A', outpatient.id)

    expect(completedDispense.pharmacyStatus).toBe('completed')
    expect(completedDispense.pharmacyDispensedAt).toBeDefined()
    expect(completedDispense.status).toBe('finished')

    // 10. Doctor queue list now displays finished status
    const doctorQueueFinal = await listEncounters('A', {
      locationIdentifier: 'POLI-UMUM',
    })
    const finalDoctorItem = doctorQueueFinal.find((e) => e.id === outpatient.id)
    expect(finalDoctorItem?.status).toBe('finished')
    expect(finalDoctorItem?.pharmacyStatus).toBe('completed')
  }, 20000)
})

import { describe, expect, test, spyOn, beforeAll } from 'bun:test'
import axios from 'axios'
import { eq } from 'drizzle-orm'

import { db } from '@/db'
import { encounters, patients } from '@/db/schema'
import { submitDoctorAssessment } from '#/services/encounter.service'
import {
  toolQueryIcd10,
  toolKirimResepFarmasi,
  toolRujukanInternal,
  toolRujukanEksternal,
  toolKirimRawatInap,
  toolSelesaikanPasien,
  toolRevisiResepFarmasi,
  toolRevisiRujukan,
  LOINC_VITAL_SIGNS,
} from '#/components/screens/byok/tools/doctor-agent-tools'
import { searchIcd10 } from '#/config/icd10-dataset'
import type { EncounterItem } from '#/services/encounter-api.service'

beforeAll(() => {
  spyOn(axios, 'post').mockImplementation(async (url: string, data: any) => {
    if (url === '/api/encounters/assessment') {
      const result = await submitDoctorAssessment('A', data)
      return { data: { data: result } } as any
    }
    return { data: { data: {} } } as any
  })
})

describe('Doctor AI Agent Harness: Comprehensive Unexpected & Random Scenarios', () => {
  describe('1. Informal Slang, Jargon & Symptom Dialects to ICD-10 Mapping', () => {
    test('Scenario: Severe dehydration from layman diarrhea ("mencret 8x muntaber")', () => {
      const query = 'pasien lemes tensi 90/60 curiga dehidrasi krn mencret muntaber 8x sehari'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      const codes = results.map((r) => r.code)
      // A09 (Gastroenteritis/Diare) or E86 (Dehidrasi)
      expect(codes.some((c) => c.startsWith('A09') || c.startsWith('E86') || c.startsWith('K'))).toBe(true)
    })

    test('Scenario: Severe toothache with abscess slang ("gigi geraham bolong nyut-nyutan")', () => {
      const query = 'gusi bengkak nyut-nyutan gigi geraham bolong karies'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      const codes = results.map((r) => r.code)
      // K02 (Karies) or K04 (Pulpitis)
      expect(codes.some((c) => c.startsWith('K02') || c.startsWith('K04'))).toBe(true)
    })

    test('Scenario: Layman hypertension slang ("tensi jebol 180/110 pusing tengkuk kaku")', () => {
      const query = 'tensi jebol 180/110 pusing tengkuk kaku darah tinggi'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('I10')
      expect(results[0].nameId.toLowerCase()).toContain('hipertensi')
    })

    test('Scenario: Pediatric fever with red spots slang ("demam berdarah bintik merah trombosit anjlok dbd")', () => {
      const query = 'demam berdarah bintik merah trombosit anjlok dbd'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('A91')
    })

    test('Scenario: Night fever with dirty tongue ("demam tinggi malam hari lidah kotor tipes")', () => {
      const query = 'demam tinggi malam hari lidah kotor tipes'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('A01.0')
    })

    test('Scenario: Chronic cough with bloody sputum ("batuk lama flek paru batuk darah tbc")', () => {
      const query = 'batuk lama flek paru batuk berdarah tbc'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('A15.0')
    })

    test('Scenario: Painful unilateral blistering rash ("kulit melepuh sesisi gatal perih cacar ular herpes")', () => {
      const query = 'kulit melepuh sesisi gatal perih cacar ular herpes zoster'
      const results = toolQueryIcd10(query)
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('B02.9')
    })
  })

  describe('2. Vital Signs & Mixed Language Extraction Shorthand', () => {
    test('Scenario: Random sentence order with custom punctuation and mixed English', () => {
      const text = 'Waduh dok, pt looks pale! bp: 135/88 mmHg, heart rate=84 bpm, temp: 37.4 C, resp=19/mnt'
      
      const bpMatch = text.match(/(\d{2,3})\s*\/\s*(\d{2,3})/)
      const hrMatch = text.match(/(?:nadi|hr|heart\s*rate)\s*[:=]?\s*(\d{2,3})/i)
      const tempMatch = text.match(/(?:suhu|temp|t)\s*[:=]?\s*(\d{2}(?:\.\d)?)/i)
      const rrMatch = text.match(/(?:rr|resp|napas)\s*[:=]?\s*(\d{1,2})/i)

      expect(bpMatch).not.toBeNull()
      expect(Number(bpMatch![1])).toBe(135)
      expect(Number(bpMatch![2])).toBe(88)

      expect(hrMatch).not.toBeNull()
      expect(Number(hrMatch![1])).toBe(84)

      expect(tempMatch).not.toBeNull()
      expect(Number(tempMatch![1])).toBe(37.4)

      expect(rrMatch).not.toBeNull()
      expect(Number(rrMatch![1])).toBe(19)
    })
  })

  describe('3. Robust Fallback for Gibberish & Noise', () => {
    test('Scenario: Doctor inputs accidental gibberish or non-medical string', () => {
      const gibberish = 'asdfghjkl qwertyuiop 1234567890 !@#$%^&*()'
      const results = toolQueryIcd10(gibberish)
      expect(results).toBeDefined()
      expect(results.length).toBeGreaterThan(0)
      // Should gracefully return default general examination instead of crashing
      expect(results[0].code).toBe('Z00.0')
    })

    test('Scenario: Empty or whitespace query', () => {
      const results = toolQueryIcd10('   ')
      expect(results).toBeDefined()
      expect(results.length).toBeGreaterThan(0)
      expect(results[0].code).toBe('Z00.0')
    })
  })

  describe('4. Connector Tools Integration with Live SIMRS Database', () => {
    test('Scenario: Execute prescription to pharmacy queue with LOINC vital signs', async () => {
      // 1. Create test patient & encounter
      let [patient] = await db
        .select()
        .from(patients)
        .limit(1)

      if (!patient) {
        ;[patient] = await db
          .insert(patients)
          .values({
            satusehatOrganization: 'A',
            nameText: 'Pasien Uji Skenario',
            name: [{ text: 'Pasien Uji Skenario', use: 'official' }],
            identifier: [{ system: 'https://fhir.kemkes.go.id/id/nik', use: 'official', value: '3171019999990888' }],
            nik: '3171019999990888',
            birthDate: '1990-05-12',
          })
          .returning()
      }

      const [enc] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: patient.id,
          patientName: 'Pasien Uji Skenario',
          queueNumber: 'B-099',
          locationId: 'loc-umum',
          locationName: 'Poliklinik Umum',
          locationIdentifier: 'POLI-UMUM',
          encounterType: 'ambulatory',
          status: 'in-progress',
          complaint: 'Sakit tenggorokan dan batuk kering',
        })
        .returning()

      const encounterItem: EncounterItem = {
        ...enc,
        createdAt: enc.createdAt.toISOString(),
        updatedAt: enc.updatedAt.toISOString(),
        periodStart: enc.periodStart.toISOString(),
        periodEnd: enc.periodEnd ? enc.periodEnd.toISOString() : null,
      } as any

      // 2. Doctor prescribes via tool
      const res = await toolKirimResepFarmasi({
        encounter: encounterItem,
        prescription: 'Amoxicillin 500mg 3x1 tablet sesudah makan\nParacetamol 500mg 3x1 tablet',
        diagnosis: 'Faringitis Akut',
        diagnosisCode: 'J02.9',
        vitalSigns: {
          sistole: 120,
          diastole: 80,
          heartRate: 82,
          temperature: 37.1,
          respiratoryRate: 18,
        },
      })

      expect(res.encounter).toBeDefined()
      expect(res.encounter.actionType).toBe('resep_obat')
      expect(res.encounter.prescription).toContain('Amoxicillin')
      expect(res.encounter.assessment?.diagnosisCode).toBe('J02.9')

      // Verify in DB
      const [updated] = await db
        .select()
        .from(encounters)
        .where(eq(encounters.id, enc.id))
      expect(updated.actionType).toBe('resep_obat')
      expect(updated.prescription).toContain('Amoxicillin')
    }, 45000)

    test('Scenario: Execute internal referral to another poliklinik', async () => {
      const [enc] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: (await db.select().from(patients).limit(1))[0].id,
          patientName: 'Pasien Rujukan Internal',
          queueNumber: 'B-100',
          locationId: 'loc-umum',
          locationName: 'Poliklinik Umum',
          locationIdentifier: 'POLI-UMUM',
          encounterType: 'ambulatory',
          status: 'in-progress',
        })
        .returning()

      const encounterItem: EncounterItem = {
        ...enc,
        createdAt: enc.createdAt.toISOString(),
        updatedAt: enc.updatedAt.toISOString(),
        periodStart: enc.periodStart.toISOString(),
        periodEnd: null,
      } as any

      const res = await toolRujukanInternal({
        encounter: encounterItem,
        targetPoli: 'POLI-PENYAKIT-DALAM',
        referralReason: 'Curiga komplikasi diabetes melitus',
        diagnosis: 'Diabetes Melitus Tipe 2',
        diagnosisCode: 'E11.9',
      })

      expect(res.encounter.actionType).toBe('rujukan_internal')
      expect(res.encounter.actionDetails?.targetPoli).toBe('POLI-PENYAKIT-DALAM')
    }, 45000)

    test('Scenario: Execute external referral to specialized hospital', async () => {
      const [enc] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: (await db.select().from(patients).limit(1))[0].id,
          patientName: 'Pasien Rujukan Eksternal',
          queueNumber: 'B-101',
          locationId: 'loc-umum',
          locationName: 'Poliklinik Umum',
          locationIdentifier: 'POLI-UMUM',
          encounterType: 'ambulatory',
          status: 'in-progress',
        })
        .returning()

      const encounterItem: EncounterItem = {
        ...enc,
        createdAt: enc.createdAt.toISOString(),
        updatedAt: enc.updatedAt.toISOString(),
        periodStart: enc.periodStart.toISOString(),
        periodEnd: null,
      } as any

      const res = await toolRujukanEksternal({
        encounter: encounterItem,
        targetHospital: 'RSUP Dr. Sardjito',
        targetPoli: 'POLI-BEDAH',
        referralReason: 'Indikasi bedah digestif lanjutan',
        diagnosis: 'Kolelitiasis',
        diagnosisCode: 'K80.8',
      })

      expect(res.encounter.actionType).toBe('rujukan_eksternal')
      expect(res.encounter.actionDetails?.targetHospital).toBe('RSUP Dr. Sardjito')
    }, 45000)

    test('Scenario: Execute inpatient admission (Rawat Inap)', async () => {
      const [enc] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: (await db.select().from(patients).limit(1))[0].id,
          patientName: 'Pasien Rawat Inap Ranap',
          queueNumber: 'B-102',
          locationId: 'loc-umum',
          locationName: 'Poliklinik Umum',
          locationIdentifier: 'POLI-UMUM',
          encounterType: 'ambulatory',
          status: 'in-progress',
        })
        .returning()

      const encounterItem: EncounterItem = {
        ...enc,
        createdAt: enc.createdAt.toISOString(),
        updatedAt: enc.updatedAt.toISOString(),
        periodStart: enc.periodStart.toISOString(),
        periodEnd: null,
      } as any

      const res = await toolKirimRawatInap({
        encounter: encounterItem,
        ward: 'Ruang Melati',
        room: 'Kamar 204 Bed A',
        diagnosis: 'Demam Berdarah Dengue',
        diagnosisCode: 'A91',
        notes: 'Perlu observasi trombosit dan hidrasi cairan IV intensif',
      })

      expect(res.encounter.actionType).toBe('rawat_inap')
      expect(res.encounter.actionDetails?.ward).toBe('Ruang Melati')
      expect(res.inpatientEncounter).toBeDefined()
    }, 45000)

    test('Scenario: Execute routine discharge without medication (Selesai Rawat Jalan)', async () => {
      const [enc] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: (await db.select().from(patients).limit(1))[0].id,
          patientName: 'Pasien Selesai Pulang',
          queueNumber: 'B-103',
          locationId: 'loc-umum',
          locationName: 'Poliklinik Umum',
          locationIdentifier: 'POLI-UMUM',
          encounterType: 'ambulatory',
          status: 'in-progress',
        })
        .returning()

      const encounterItem: EncounterItem = {
        ...enc,
        createdAt: enc.createdAt.toISOString(),
        updatedAt: enc.updatedAt.toISOString(),
        periodStart: enc.periodStart.toISOString(),
        periodEnd: null,
      } as any

      const res = await toolSelesaikanPasien({
        encounter: encounterItem,
        diagnosis: 'Pemeriksaan Kesehatan Umum Berkala',
        diagnosisCode: 'Z00.0',
        notes: 'Hasil normal. Pasien diberikan edukasi pola hidup sehat.',
      })

      expect(res.encounter.status).toBe('finished')
      expect(res.encounter.actionType).toBe('none')
    }, 45000)
  })
})

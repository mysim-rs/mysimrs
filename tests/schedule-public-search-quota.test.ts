import { describe, expect, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'

import { db } from '#/db'
import {
  encounters,
  facilities,
  patients,
  user,
} from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import {
  createSchedule,
  deleteSchedule,
  searchPublicSchedules,
} from '#/services/schedule.service'

describe('Public Schedule Search - Quota & Layman Query (Issue #5)', () => {
  // Helper to get or create test patient
  async function getOrCreatePatient(org: 'A' | 'B', nik: string, name: string) {
    let [patient] = await db
      .select()
      .from(patients)
      .where(and(eq(patients.nik, nik), eq(patients.satusehatOrganization, org)))
      .limit(1)

    if (!patient) {
      ;[patient] = await db
        .insert(patients)
        .values({
          satusehatOrganization: org,
          nik,
          nameText: name,
          name: [{ text: name, use: 'official' }],
          identifier: [
            { system: 'https://fhir.kemkes.go.id/id/nik', value: nik },
          ],
        })
        .returning()
    }
    return patient
  }

  // Helper to get doctor
  async function getDoctor(org: 'A' | 'B') {
    const docs = await db
      .select()
      .from(user)
      .where(and(eq(user.satusehatOrganization, org), eq(user.role, 'dokter')))
      .limit(2)
    return docs
  }

  // Helper to get facility
  async function getFacility(org: 'A' | 'B', identifier: string) {
    const facs = await db
      .select()
      .from(facilities)
      .where(
        and(
          eq(facilities.satusehatOrganization, org),
          eq(facilities.identifier, identifier),
        ),
      )
      .limit(1)
    return facs[0]
  }

  test('calculates bookedQuota, remainingQuota, and isFull based on real encounters', async () => {
    const doctors = await getDoctor('A')
    const facility = await getFacility('A', 'POLI-UMUM')
    const testDate = new Date()
    const testDateStr = formatDateString(testDate)
    const testDayOfWeek = convertDateToDayOfWeek(testDate)
    const uniqueSessionCode = `QUOTA-TEST-${Date.now()}`

    const schedule = await createSchedule(
      'A',
      {
        doctorId: doctors[0].id,
        facilityId: facility.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Tes Quota',
        sessionCode: uniqueSessionCode,
        startTime: '08:00',
        endTime: '11:00',
        quota: 2,
      },
      'administrasi',
    )

    try {
      // 1. Initial search: booked = 0, remaining = 2, isFull = false
      const initialResults = await searchPublicSchedules('A', {
        date: testDateStr,
        query: uniqueSessionCode,
      })

      expect(initialResults.length).toBe(1)
      const initialItem = initialResults[0]
      expect(initialItem.session.quota).toBe(2)
      expect(initialItem.session.bookedQuota).toBe(0)
      expect(initialItem.session.remainingQuota).toBe(2)
      expect(initialItem.session.isFull).toBe(false)

      // 2. Book 1 encounter
      const patient1 = await getOrCreatePatient('A', '3201010101019901', 'Pasien Quota 1')
      await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: patient1.id,
          patientName: patient1.nameText,
          encounterType: 'ambulatory',
          status: 'planned',
          bookingDate: testDateStr,
          scheduleId: schedule.id,
          sessionCode: uniqueSessionCode,
          locationId: facility.id,
          locationIdentifier: 'POLI-UMUM',
          locationName: facility.name,
          queueNumber: `UMU-Q-01`,
        })
        .returning()

      const afterOneBooking = await searchPublicSchedules('A', {
        date: testDateStr,
        query: uniqueSessionCode,
      })

      expect(afterOneBooking.length).toBe(1)
      expect(afterOneBooking[0].session.bookedQuota).toBe(1)
      expect(afterOneBooking[0].session.remainingQuota).toBe(1)
      expect(afterOneBooking[0].session.isFull).toBe(false)

      // 3. Book 2nd encounter to reach hard quota limit (quota = 2)
      const patient2 = await getOrCreatePatient('A', '3201010101019902', 'Pasien Quota 2')
      await db
        .insert(encounters)
        .values({
          satusehatOrganization: 'A',
          patientId: patient2.id,
          patientName: patient2.nameText,
          encounterType: 'ambulatory',
          status: 'planned',
          bookingDate: testDateStr,
          scheduleId: schedule.id,
          sessionCode: uniqueSessionCode,
          locationId: facility.id,
          locationIdentifier: 'POLI-UMUM',
          locationName: facility.name,
          queueNumber: `UMU-Q-02`,
        })
        .returning()

      const afterFull = await searchPublicSchedules('A', {
        date: testDateStr,
        query: uniqueSessionCode,
      })

      expect(afterFull.length).toBe(1)
      expect(afterFull[0].session.bookedQuota).toBe(2)
      expect(afterFull[0].session.remainingQuota).toBe(0)
      expect(afterFull[0].session.isFull).toBe(true)

      // 4. When availableOnly is true, full session is filtered out
      const availableOnly = await searchPublicSchedules('A', {
        date: testDateStr,
        query: uniqueSessionCode,
        availableOnly: true,
      })

      expect(availableOnly.length).toBe(0)

      // Clean up encounters
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
    } finally {
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
      await deleteSchedule('A', schedule.id, 'administrasi')
    }
  }, 30000)

  test('resolves layman queries for obgyn and anak correctly', async () => {
    const doctors = await getDoctor('A')
    const obgynFacility = await getFacility('A', 'POLI-KEBIDANAN')
    const anakFacility = await getFacility('A', 'POLI-ANAK')

    const testDate = new Date()
    const testDateStr = formatDateString(testDate)
    const testDayOfWeek = convertDateToDayOfWeek(testDate)
    const codeObgyn = `OBGYN-LAYMAN-${Date.now()}`
    const codeAnak = `ANAK-LAYMAN-${Date.now()}`

    const obgynSchedule = await createSchedule(
      'A',
      {
        doctorId: doctors[0].id,
        facilityId: obgynFacility.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Layman Obgyn',
        sessionCode: codeObgyn,
        startTime: '09:00',
        endTime: '12:00',
        quota: 10,
      },
      'administrasi',
    )

    const anakSchedule = await createSchedule(
      'A',
      {
        doctorId: doctors[1]?.id || doctors[0].id,
        facilityId: anakFacility.id,
        dayOfWeek: testDayOfWeek,
        sessionLabel: 'Sesi Layman Anak',
        sessionCode: codeAnak,
        startTime: '13:00',
        endTime: '16:00',
        quota: 10,
      },
      'administrasi',
    )

    try {
      // Layman queries for obgyn
      const obgynLaymanQueries = [
        'obgyn',
        'kandungan',
        'dokter kandungan',
        'kebidanan',
        'periksa hamil',
        'usg kandungan',
        'spog',
      ]

      for (const q of obgynLaymanQueries) {
        const results = await searchPublicSchedules('A', {
          date: testDateStr,
          query: q,
        })
        expect(results.some((r) => r.id === obgynSchedule.id)).toBe(true)
      }

      // Layman queries for anak
      const anakLaymanQueries = [
        'anak',
        'spesialis anak',
        'pediatri',
        'dokter anak hari ini',
        'bayi demam',
        'imunisasi anak',
        'sp.a',
      ]

      for (const q of anakLaymanQueries) {
        const results = await searchPublicSchedules('A', {
          date: testDateStr,
          query: q,
        })
        expect(results.some((r) => r.id === anakSchedule.id)).toBe(true)
      }
    } finally {
      await deleteSchedule('A', obgynSchedule.id, 'administrasi')
      await deleteSchedule('A', anakSchedule.id, 'administrasi')
    }
  }, 30000)
})

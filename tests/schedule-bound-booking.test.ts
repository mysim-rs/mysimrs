import { describe, expect, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'

import { db } from '#/db'
import {
  encounters,
  facilities,
  patients,
  practitionerSchedules,
  scheduleOverrides,
  user,
} from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import {
  createEncounter,
  updateEncounterStatus,
} from '#/services/encounter.service'
import {
  BookingDateOutOfRangeError,
  BookingValidationError,
  CrossTenantBookingError,
  HardQuotaExceededError,
  PracticeSessionClosedError,
  ScheduleMismatchError,
} from '#/types/booking'

describe('Schedule Bound Encounter & Hard Quota Cap (Issue #4)', () => {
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
    const [fac] = await db
      .select()
      .from(facilities)
      .where(
        and(
          eq(facilities.satusehatOrganization, org),
          eq(facilities.identifier, identifier),
        ),
      )
      .limit(1)
    return fac
  }

  test('outpatient booking binds schedule, date, session code/label, and effective doctor', async () => {
    const patient = await getOrCreatePatient('A', '3201010101010001', 'Budi Santoso')
    const [doc] = await getDoctor('A')
    const fac = await getFacility('A', 'POLI-PENYAKIT-DALAM')

    const today = new Date()
    const todayStr = formatDateString(today)
    const todayDay = convertDateToDayOfWeek(today)

    // Create a practice session for today's day of week
    const [schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: doc.id,
        doctorName: doc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek: todayDay,
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
        status: 'active',
      })
      .returning()

    try {
      const encounter = await createEncounter('A', {
        patientId: patient.id,
        scheduleId: schedule.id,
        bookingDate: todayStr,
        complaint: 'Kontrol diabetes melitus',
      })

      expect(encounter).toBeDefined()
      expect(encounter.scheduleId).toBe(schedule.id)
      expect(encounter.bookingDate).toBe(todayStr)
      expect(encounter.sessionCode).toBe('PAGI')
      expect(encounter.sessionLabel).toBe('Sesi Pagi')
      expect(encounter.practitionerId).toBe(doc.id)
      expect(encounter.practitionerName).toBe(doc.name)
      expect(encounter.locationIdentifier).toBe('POLI-PENYAKIT-DALAM')
      expect(encounter.status).toBe('planned')
      // Format should be [KODE_POLI]-[KODE_SESI]-[NOMOR] e.g. INT-P-01
      expect(encounter.queueNumber).toMatch(/^INT-P-\d{2}$/)
    } finally {
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, schedule.id))
    }
  }, 30000)

  test('queue number format [KODE_POLI]-[KODE_SESI]-[NOMOR] is unique and never reused even after cancellation', async () => {
    const patient1 = await getOrCreatePatient('A', '3201010101010002', 'Pasien Satu')
    const patient2 = await getOrCreatePatient('A', '3201010101010003', 'Pasien Dua')
    const patient3 = await getOrCreatePatient('A', '3201010101010004', 'Pasien Tiga')
    const [doc] = await getDoctor('A')
    const fac = await getFacility('A', 'POLI-PENYAKIT-DALAM')

    const today = new Date()
    const dateStr = formatDateString(today)
    const todayDay = convertDateToDayOfWeek(today)

    const [schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: doc.id,
        doctorName: doc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek: todayDay,
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
        status: 'active',
      })
      .returning()

    try {
      // 1. Patient 1 books
      const enc1 = await createEncounter('A', {
        patientId: patient1.id,
        scheduleId: schedule.id,
        bookingDate: dateStr,
      })
      const seq1 = Number(enc1.queueNumber.split('-')[2])
      expect(seq1).toBeGreaterThanOrEqual(1)

      // 2. Patient 1 cancels
      await updateEncounterStatus('A', enc1.id, 'cancelled')

      // 3. Patient 2 books -> must receive NEXT sequence, NOT reuse cancelled enc1 sequence
      const enc2 = await createEncounter('A', {
        patientId: patient2.id,
        scheduleId: schedule.id,
        bookingDate: dateStr,
      })
      const seq2 = Number(enc2.queueNumber.split('-')[2])
      expect(seq2).toBe(seq1 + 1)

      // 4. Patient 3 books -> must receive NEXT sequence
      const enc3 = await createEncounter('A', {
        patientId: patient3.id,
        scheduleId: schedule.id,
        bookingDate: dateStr,
      })
      const seq3 = Number(enc3.queueNumber.split('-')[2])
      expect(seq3).toBe(seq2 + 1)
    } finally {
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, schedule.id))
    }
  }, 30000)

  test('override replacement doctor is bound to encounter when active on booking date', async () => {
    const patient = await getOrCreatePatient('A', '3201010101010005', 'Pasien Pengganti')
    const docs = await getDoctor('A')
    const primaryDoc = docs[0]
    const replacementDoc = docs[1]
    const fac = await getFacility('A', 'POLI-UMUM')

    const today = new Date()
    const dateStr = formatDateString(today)
    const todayDay = convertDateToDayOfWeek(today)

    const [schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: primaryDoc.id,
        doctorName: primaryDoc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek: todayDay,
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
        status: 'active',
      })
      .returning()

    // Create override with replacement doctor
    const [override] = await db
      .insert(scheduleOverrides)
      .values({
        satusehatOrganization: 'A',
        scheduleId: schedule.id,
        overrideDate: dateStr,
        isClosed: false,
        replacementDoctorId: replacementDoc.id,
        replacementDoctorName: replacementDoc.name,
      })
      .returning()

    try {
      const enc = await createEncounter('A', {
        patientId: patient.id,
        scheduleId: schedule.id,
        bookingDate: dateStr,
      })

      expect(enc.practitionerId).toBe(replacementDoc.id)
      expect(enc.practitionerName).toBe(replacementDoc.name)
      expect(enc.queueNumber).toMatch(/^UMU-P-\d{2}$/)
    } finally {
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
      await db.delete(scheduleOverrides).where(eq(scheduleOverrides.id, override.id))
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, schedule.id))
    }
  }, 30000)

  test('rejects booking when session is closed on override date without creating encounter', async () => {
    const patient = await getOrCreatePatient('A', '3201010101010006', 'Pasien Tutup')
    const [doc] = await getDoctor('A')
    const fac = await getFacility('A', 'POLI-UMUM')

    const today = new Date()
    const dateStr = formatDateString(today)
    const todayDay = convertDateToDayOfWeek(today)

    const [schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: doc.id,
        doctorName: doc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek: todayDay,
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
        status: 'active',
      })
      .returning()

    const [override] = await db
      .insert(scheduleOverrides)
      .values({
        satusehatOrganization: 'A',
        scheduleId: schedule.id,
        overrideDate: dateStr,
        isClosed: true,
        reason: 'Dokter cuti seminar nasional',
      })
      .returning()

    try {
      const countBefore = await db.select().from(encounters)

      await expect(
        createEncounter('A', {
          patientId: patient.id,
          scheduleId: schedule.id,
          bookingDate: dateStr,
        }),
      ).rejects.toThrow(PracticeSessionClosedError)

      const countAfter = await db.select().from(encounters)
      expect(countAfter.length).toBe(countBefore.length)
    } finally {
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
      await db.delete(scheduleOverrides).where(eq(scheduleOverrides.id, override.id))
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, schedule.id))
    }
  }, 30000)

  test('rejects booking when date is outside H-0 to H+7 range without creating encounter', async () => {
    const patient = await getOrCreatePatient('A', '3201010101010007', 'Pasien Luar Rentang')
    const [doc] = await getDoctor('A')
    const fac = await getFacility('A', 'POLI-UMUM')

    const [schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: doc.id,
        doctorName: doc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek: 1, // Monday
        sessionLabel: 'Sesi Pagi',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
        status: 'active',
      })
      .returning()

    try {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000)
      const pastDateStr = formatDateString(pastDate)

      // Past date (H-1)
      await expect(
        createEncounter('A', {
          patientId: patient.id,
          scheduleId: schedule.id,
          bookingDate: pastDateStr,
        }),
      ).rejects.toThrow(BookingDateOutOfRangeError)

      const futureDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
      const futureDateStr = formatDateString(futureDate)

      // Far future date (H+10)
      await expect(
        createEncounter('A', {
          patientId: patient.id,
          scheduleId: schedule.id,
          bookingDate: futureDateStr,
        }),
      ).rejects.toThrow(BookingDateOutOfRangeError)

      // Missing booking date rejects with BookingValidationError
      await expect(
        createEncounter('A', {
          patientId: patient.id,
          scheduleId: schedule.id,
        } as any),
      ).rejects.toThrow(BookingValidationError)

      // Find a date within H-0..H+7 that does NOT match schedule.dayOfWeek (which is 1)
      const now = new Date()
      let mismatchedDateStr = ''
      for (let i = 0; i <= 7; i++) {
        const d = new Date(now.getTime() + i * 24 * 60 * 60 * 1000)
        if (convertDateToDayOfWeek(d) !== 1) {
          mismatchedDateStr = formatDateString(d)
          break
        }
      }

      await expect(
        createEncounter('A', {
          patientId: patient.id,
          scheduleId: schedule.id,
          bookingDate: mismatchedDateStr,
        }),
      ).rejects.toThrow(ScheduleMismatchError)
    } finally {
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, schedule.id))
    }
  }, 30000)

  test('rejects cross-tenant booking attempt without creating encounter', async () => {
    const patientB = await getOrCreatePatient('B', '3201010101010008', 'Pasien RS B')
    const [docA] = await getDoctor('A')
    const facA = await getFacility('A', 'POLI-UMUM')

    const today = new Date()
    const dateStr = formatDateString(today)
    const todayDay = convertDateToDayOfWeek(today)

    const [scheduleA] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: docA.id,
        doctorName: docA.name,
        facilityId: facA.id,
        facilityName: facA.name,
        facilityIdentifier: facA.identifier,
        dayOfWeek: todayDay,
        sessionLabel: 'Sesi RS A',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 10,
        status: 'active',
      })
      .returning()

    try {
      // Patient from B trying to book schedule belonging to A
      await expect(
        createEncounter('B', {
          patientId: patientB.id,
          scheduleId: scheduleA.id,
          bookingDate: dateStr,
        }),
      ).rejects.toThrow(CrossTenantBookingError)
    } finally {
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, scheduleA.id))
    }
  }, 30000)

  test('concurrency check: 2 simultaneous requests on 1 remaining quota results in exactly 1 booking', async () => {
    const patientX = await getOrCreatePatient('A', '3201010101010009', 'Pasien Konkuren 1')
    const patientY = await getOrCreatePatient('A', '3201010101010010', 'Pasien Konkuren 2')
    const [doc] = await getDoctor('A')
    const fac = await getFacility('A', 'POLI-UMUM')

    const today = new Date()
    const dateStr = formatDateString(today)
    const todayDay = convertDateToDayOfWeek(today)

    // Quota = 1!
    const [schedule] = await db
      .insert(practitionerSchedules)
      .values({
        satusehatOrganization: 'A',
        doctorId: doc.id,
        doctorName: doc.name,
        facilityId: fac.id,
        facilityName: fac.name,
        facilityIdentifier: fac.identifier,
        dayOfWeek: todayDay,
        sessionLabel: 'Sesi Terbatas',
        sessionCode: 'PAGI',
        startTime: '08:00',
        endTime: '12:00',
        quota: 1,
        status: 'active',
      })
      .returning()

    try {
      const results = await Promise.allSettled([
        createEncounter('A', {
          patientId: patientX.id,
          scheduleId: schedule.id,
          bookingDate: dateStr,
        }),
        createEncounter('A', {
          patientId: patientY.id,
          scheduleId: schedule.id,
          bookingDate: dateStr,
        }),
      ])

      const fulfilled = results.filter((r) => r.status === 'fulfilled')
      const rejected = results.filter((r) => r.status === 'rejected')

      expect(fulfilled.length).toBe(1)
      expect(rejected.length).toBe(1)

      const rejectionReason = (rejected[0] as PromiseRejectedResult).reason
      expect(
        rejectionReason instanceof HardQuotaExceededError ||
          rejectionReason?.message?.includes('penuh'),
      ).toBe(true)

      // Verify DB count
      const activeBookings = await db
        .select()
        .from(encounters)
        .where(
          and(
            eq(encounters.scheduleId, schedule.id),
            eq(encounters.bookingDate, dateStr),
          ),
        )

      expect(activeBookings.length).toBe(1)
    } finally {
      await db.delete(encounters).where(eq(encounters.scheduleId, schedule.id))
      await db.delete(practitionerSchedules).where(eq(practitionerSchedules.id, schedule.id))
    }
  }, 30000)

  test('non-outpatient (inpatient) encounters work without schedule binding', async () => {
    const patient = await getOrCreatePatient('A', '3201010101010011', 'Pasien Ranap')

    const ranapEncounter = await createEncounter('A', {
      patientId: patient.id,
      encounterType: 'inpatient',
      locationIdentifier: 'WARD-MELATI',
      ward: 'Ruang Melati',
      room: 'Bed 101',
      complaint: 'Rawat inap pasca bedah',
    })

    expect(ranapEncounter).toBeDefined()
    expect(ranapEncounter.encounterType).toBe('inpatient')
    expect(ranapEncounter.scheduleId).toBeNull()
  }, 30000)
})

import { afterEach, describe, expect, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'

import { db } from '#/db'
import {
  encounters,
  facilities,
  patients,
  practitionerSchedules,
  user,
} from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { reschedulePublicAppointment } from '#/services/appointment-reschedule.service'
import { createSchedule, deleteSchedule } from '#/services/schedule.service'

type Fixture = {
  patientId: string
  encounterId: string
  queueNumber: string
  birthDate: string
  nik: string
  targetScheduleId: string
  targetDate: string
  targetCode: string
}

const createdSchedules: string[] = []
const createdPatients: string[] = []
const createdEncounterIds: string[] = []

async function fixture(quota = 2): Promise<Fixture> {
  const doctorRows = await db
    .select()
    .from(user)
    .where(and(eq(user.satusehatOrganization, 'A'), eq(user.role, 'dokter')))
    .limit(1)
  const doctor = doctorRows.at(0)
  const facilityRows = await db
    .select()
    .from(facilities)
    .where(
      and(
        eq(facilities.satusehatOrganization, 'A'),
        eq(facilities.identifier, 'POLI-UMUM'),
      ),
    )
    .limit(1)
  const facility = facilityRows.at(0)
  if (!doctor || !facility)
    throw new Error('Test doctor and facility seed required')

  const targetDateObj = new Date()
  targetDateObj.setDate(targetDateObj.getDate() + 1)
  const targetDate = formatDateString(targetDateObj)
  const sourceDateObj = new Date()
  sourceDateObj.setDate(sourceDateObj.getDate() + 6)
  const sourceDate = formatDateString(sourceDateObj)
  const targetCode = `RS${Date.now()}${Math.floor(Math.random() * 1000)}`
  const source = await createSchedule(
    'A',
    {
      doctorId: doctor.id,
      facilityId: facility.id,
      dayOfWeek: convertDateToDayOfWeek(sourceDate),
      sessionLabel: 'Sesi Lama Reschedule',
      sessionCode: `${targetCode}O`,
      startTime: '23:00',
      endTime: '23:30',
      quota: 5,
    },
    'administrasi',
  )
  const target = await createSchedule(
    'A',
    {
      doctorId: doctor.id,
      facilityId: facility.id,
      dayOfWeek: convertDateToDayOfWeek(targetDate),
      sessionLabel: 'Sesi Tujuan Reschedule',
      sessionCode: `${targetCode}N`,
      startTime: '09:00',
      endTime: '11:00',
      quota,
    },
    'administrasi',
  )
  createdSchedules.push(source.id, target.id)

  const nik = `${Date.now()}${Math.floor(Math.random() * 1000000)}`.slice(0, 16)
  const birthDate = '1990-01-02'
  const [patient] = await db
    .insert(patients)
    .values({
      satusehatOrganization: 'A',
      nik,
      birthDate,
      nameText: 'Pasien Reschedule',
      name: [{ text: 'Pasien Reschedule', use: 'official' }],
      identifier: [{ system: 'https://fhir.kemkes.go.id/id/nik', value: nik }],
    })
    .returning()
  createdPatients.push(patient.id)

  const queueNumber = 'UMU-OLD-007'
  const [encounter] = await db
    .insert(encounters)
    .values({
      satusehatOrganization: 'A',
      patientId: patient.id,
      patientName: patient.nameText,
      patientNik: nik,
      queueNumber,
      locationId: facility.id,
      locationName: facility.name,
      locationIdentifier: facility.identifier,
      scheduleId: source.id,
      bookingDate: sourceDate,
      sessionCode: source.sessionCode,
      sessionLabel: source.sessionLabel,
      periodStart: new Date(`${sourceDate}T23:00:00`),
      status: 'planned',
    })
    .returning()
  createdEncounterIds.push(encounter.id)

  return {
    patientId: patient.id,
    encounterId: encounter.id,
    queueNumber,
    birthDate,
    nik,
    targetScheduleId: target.id,
    targetDate,
    targetCode: target.sessionCode,
  }
}

afterEach(async () => {
  for (const id of createdEncounterIds.splice(0))
    await db.delete(encounters).where(eq(encounters.id, id))
  for (const id of createdSchedules.splice(0))
    await deleteSchedule('A', id, 'administrasi')
  for (const id of createdPatients.splice(0))
    await db.delete(patients).where(eq(patients.id, id))
}, 60000)

describe('public appointment rescheduling', () => {
  test('allows rescheduling at exactly three hours and preserves the old queue number', async () => {
    const data = await fixture()
    const now = Date.now()
    await db
      .update(encounters)
      .set({ periodStart: new Date(now + 3 * 60 * 60 * 1000) })
      .where(eq(encounters.id, data.encounterId))
    const originalDateNow = Date.now
    Date.now = () => now
    let replacement: typeof encounters.$inferSelect
    try {
      replacement = await reschedulePublicAppointment('A', {
        encounterId: data.encounterId,
        targetScheduleId: data.targetScheduleId,
        targetBookingDate: data.targetDate,
        nik: data.nik,
        birthDate: data.birthDate,
        queueNumber: data.queueNumber,
      })
    } finally {
      Date.now = originalDateNow
    }

    const [old] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, data.encounterId))
    expect(old.status).toBe('cancelled')
    expect(old.cancellationReason).toBe('Rescheduled by patient')
    expect(replacement.rescheduledFromId).toBe(old.id)
    expect(replacement.status).toBe('planned')
    expect(replacement.queueNumber).toBe(`UMU-${data.targetCode}-01`)
    expect(replacement.queueNumber).not.toBe(old.queueNumber)
  }, 30000)

  test('rejects incorrect identity, non-planned encounters, and full destination quota', async () => {
    const incorrect = await fixture()
    const request = {
      encounterId: incorrect.encounterId,
      targetScheduleId: incorrect.targetScheduleId,
      targetBookingDate: incorrect.targetDate,
      nik: incorrect.nik,
      birthDate: incorrect.birthDate,
      queueNumber: incorrect.queueNumber,
    }
    for (const mismatch of [
      { nik: '0000000000000000' },
      { birthDate: '1991-01-02' },
      { queueNumber: 'UMU-OLD-008' },
    ]) {
      await expect(
        reschedulePublicAppointment('A', { ...request, ...mismatch }),
      ).rejects.toThrow('Data verifikasi tidak cocok')
    }
    const tooLate = await fixture()
    const now = Date.now()
    await db
      .update(encounters)
      .set({ periodStart: new Date(now + 3 * 60 * 60 * 1000 - 1) })
      .where(eq(encounters.id, tooLate.encounterId))
    const originalDateNow = Date.now
    Date.now = () => now
    try {
      await expect(
        reschedulePublicAppointment('A', {
          encounterId: tooLate.encounterId,
          targetScheduleId: tooLate.targetScheduleId,
          targetBookingDate: tooLate.targetDate,
          nik: tooLate.nik,
          birthDate: tooLate.birthDate,
          queueNumber: tooLate.queueNumber,
        }),
      ).rejects.toThrow(
        'Pemindahan hanya dapat dilakukan paling lambat tiga jam sebelum sesi',
      )
    } finally {
      Date.now = originalDateNow
    }

    const notPlanned = await fixture()
    await db
      .update(encounters)
      .set({ status: 'arrived' })
      .where(eq(encounters.id, notPlanned.encounterId))
    await expect(
      reschedulePublicAppointment('A', {
        encounterId: notPlanned.encounterId,
        targetScheduleId: notPlanned.targetScheduleId,
        targetBookingDate: notPlanned.targetDate,
        nik: notPlanned.nik,
        birthDate: notPlanned.birthDate,
        queueNumber: notPlanned.queueNumber,
      }),
    ).rejects.toThrow('Kunjungan tidak dapat dipindahkan')

    const full = await fixture(1)
    const [patient] = await db
      .select()
      .from(patients)
      .where(eq(patients.id, full.patientId))
    const [facility] = await db
      .select()
      .from(facilities)
      .where(eq(facilities.identifier, 'POLI-UMUM'))
      .limit(1)
    const [target] = await db
      .select()
      .from(practitionerSchedules)
      .where(eq(practitionerSchedules.id, full.targetScheduleId))
    const [occupied] = await db
      .insert(encounters)
      .values({
        satusehatOrganization: 'A',
        patientId: patient.id,
        patientName: patient.nameText,
        queueNumber: `UMU-${full.targetCode}-01`,
        locationId: facility.id,
        locationName: facility.name,
        locationIdentifier: facility.identifier,
        scheduleId: target.id,
        bookingDate: full.targetDate,
        sessionCode: target.sessionCode,
        status: 'planned',
      })
      .returning()
    createdEncounterIds.push(occupied.id)

    await expect(
      reschedulePublicAppointment('A', {
        encounterId: full.encounterId,
        targetScheduleId: full.targetScheduleId,
        targetBookingDate: full.targetDate,
        nik: full.nik,
        birthDate: full.birthDate,
        queueNumber: full.queueNumber,
      }),
    ).rejects.toThrow('Kuota sesi tujuan telah penuh')
    const [unchanged] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, full.encounterId))
    expect(unchanged.status).toBe('planned')
  }, 120000)
})

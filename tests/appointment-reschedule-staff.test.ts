import { afterEach, describe, expect, mock, test } from 'bun:test'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db'
import { verifyStaffAppointment } from '#/services/appointment-reschedule-persistence'
import { encounters, facilities, patients, user } from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import {
  listStaffReschedulableAppointments,
  rescheduleStaffAppointment,
} from '#/services/appointment-reschedule.service'
import { createSchedule, deleteSchedule } from '#/services/schedule.service'

const authenticatedStaffRole = 'administrasi'
mock.module('#/lib/auth-session', () => ({
  requireSessionOrganization: async () => ({
    session: { user: { id: 'staff-account-42', role: authenticatedStaffRole } },
    organization: 'A',
  }),
}))

const { Route } = await import('#/routes/api/encounters/staff-reschedule')
// TanStack route options omit server handler types in this test boundary.
type StaffHandler = (context: { request: Request }) => Promise<Response>
const routeOptions = Route.options as unknown as {
  server?: { handlers?: { GET?: StaffHandler; POST?: StaffHandler } }
}
const staffHandlers = routeOptions.server?.handlers

if (!staffHandlers?.GET || !staffHandlers.POST) {
  throw new Error('Staff reschedule handlers missing')
}

const candidateListResponseSchema = z.object({
  data: z.array(z.object({ id: z.string() })),
})
const staffRescheduleResponseSchema = z.object({
  data: z.object({ id: z.string(), queueNumber: z.string() }),
})

type Fixture = {
  encounterId: string
  patientId: string
  targetScheduleId: string
  targetDate: string
  targetCode: string
  facilityId: string
  facilityName: string
  facilityIdentifier: string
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
  const sessionCode = `STAFF${Date.now()}${Math.floor(Math.random() * 1000)}`
  const target = await createSchedule(
    'A',
    {
      doctorId: doctor.id,
      facilityId: facility.id,
      dayOfWeek: convertDateToDayOfWeek(targetDate),
      sessionLabel: 'Sesi Tujuan Petugas',
      sessionCode,
      startTime: '09:00',
      endTime: '11:00',
      quota,
    },
    'administrasi',
  )
  createdSchedules.push(target.id)

  const nik = `${Date.now()}${Math.floor(Math.random() * 1000000)}`.slice(0, 16)
  const [patient] = await db
    .insert(patients)
    .values({
      satusehatOrganization: 'A',
      nik,
      birthDate: '1990-01-02',
      nameText: 'Pasien Reschedule Petugas',
      name: [{ text: 'Pasien Reschedule Petugas', use: 'official' }],
      identifier: [{ system: 'https://fhir.kemkes.go.id/id/nik', value: nik }],
    })
    .returning()
  createdPatients.push(patient.id)

  const [encounter] = await db
    .insert(encounters)
    .values({
      satusehatOrganization: 'A',
      patientId: patient.id,
      patientName: patient.nameText,
      queueNumber: 'UMU-OLD-099',
      locationId: facility.id,
      locationName: facility.name,
      locationIdentifier: facility.identifier,
      scheduleId: target.id,
      bookingDate: targetDate,
      sessionCode: target.sessionCode,
      sessionLabel: target.sessionLabel,
      periodStart: new Date(`${targetDate}T09:00:00`),
      status: 'planned',
    })
    .returning()
  createdEncounterIds.push(encounter.id)

  return {
    encounterId: encounter.id,
    patientId: patient.id,
    targetScheduleId: target.id,
    targetDate,
    targetCode: target.sessionCode,
    facilityId: facility.id,
    facilityName: facility.name,
    facilityIdentifier: facility.identifier,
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

describe('staff-assisted appointment rescheduling', () => {
  test('moves planned encounter and records staff account identity', async () => {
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
      replacement = await rescheduleStaffAppointment(
        'A',
        {
          encounterId: data.encounterId,
          targetScheduleId: data.targetScheduleId,
          targetBookingDate: data.targetDate,
        },
        'staff-account-42',
      )
    } finally {
      Date.now = originalDateNow
    }

    const [old] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, data.encounterId))
    expect(old.status).toBe('cancelled')
    expect(old.cancellationReason).toBe(
      'Rescheduled by staff (staff-account-42)',
    )
    expect(replacement.status).toBe('planned')
    expect(replacement.rescheduledFromId).toBe(old.id)
    expect(replacement.queueNumber).toBe(`UMU-${data.targetCode}-100`)
    expect(replacement.queueNumber).not.toBe(old.queueNumber)
  }, 30000)

  test('moves an appointment through the authorized dashboard route', async () => {
    const data = await fixture()
    const listResponse = await staffHandlers.GET({
      request: new Request('http://localhost/api/encounters/staff-reschedule'),
    })
    expect(listResponse.status).toBe(200)
    const listBody = candidateListResponseSchema.parse(
      await listResponse.json(),
    )
    expect(listBody.data.some(({ id }) => id === data.encounterId)).toBe(true)

    const moveResponse = await staffHandlers.POST({
      request: new Request('http://localhost/api/encounters/staff-reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encounterId: data.encounterId,
          targetScheduleId: data.targetScheduleId,
          targetBookingDate: data.targetDate,
        }),
      }),
    })
    expect(moveResponse.status).toBe(200)
    const moveBody = staffRescheduleResponseSchema.parse(
      await moveResponse.json(),
    )
    expect(moveBody.data.queueNumber).toBe(`UMU-${data.targetCode}-100`)

    const [previous] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, data.encounterId))
    expect(previous.cancellationReason).toBe(
      'Rescheduled by staff (staff-account-42)',
    )
  }, 30000)

  test('does not expose or change another tenant appointment', async () => {
    const data = await fixture()
    const appointments = await listStaffReschedulableAppointments('B')
    expect(appointments.some(({ id }) => id === data.encounterId)).toBe(false)
    await expect(
      rescheduleStaffAppointment(
        'B',
        {
          encounterId: data.encounterId,
          targetScheduleId: data.targetScheduleId,
          targetBookingDate: data.targetDate,
        },
        'other-tenant-staff',
      ),
    ).rejects.toThrow('Sesi tujuan tidak tersedia')
    const [unchanged] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, data.encounterId))
    expect(unchanged.status).toBe('planned')
  }, 30000)

  test('treats an appointment from another tenant as not found', async () => {
    const data = await fixture()
    await expect(
      db.transaction((tx) => verifyStaffAppointment(tx, 'B', data.encounterId)),
    ).rejects.toMatchObject({ status: 404 })
  }, 30000)

  test('quota rejection leaves original appointment unchanged', async () => {
    const data = await fixture(1)
    const [occupied] = await db
      .insert(encounters)
      .values({
        satusehatOrganization: 'A',
        patientId: data.patientId,
        patientName: 'Pasien Reschedule Petugas',
        queueNumber: 'UMU-OTHER-001',
        locationId: data.facilityId,
        locationName: data.facilityName,
        locationIdentifier: data.facilityIdentifier,
        scheduleId: data.targetScheduleId,
        bookingDate: data.targetDate,
        sessionCode: data.targetCode,
        status: 'planned',
      })
      .returning()
    createdEncounterIds.push(occupied.id)

    await expect(
      rescheduleStaffAppointment(
        'A',
        {
          encounterId: data.encounterId,
          targetScheduleId: data.targetScheduleId,
          targetBookingDate: data.targetDate,
        },
        'staff-account-42',
      ),
    ).rejects.toThrow('Kuota sesi tujuan telah penuh')
    const [unchanged] = await db
      .select()
      .from(encounters)
      .where(eq(encounters.id, data.encounterId))
    expect(unchanged.status).toBe('planned')
    expect(unchanged.cancellationReason).toBeNull()
  }, 30000)
})

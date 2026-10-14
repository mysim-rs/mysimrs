import { expect, test } from 'bun:test'
import { and, eq, inArray } from 'drizzle-orm'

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
import { listDoctorQueue } from '#/services/doctor-queue.service'
import { updateEncounterStatus } from '#/services/encounter.service'

test('doctor queue scopes replacement sessions by date, clinic, session, and status', async () => {
  const suffix = crypto.randomUUID()
  const now = new Date()
  const today = formatDateString(now)
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowString = formatDateString(tomorrow)
  const doctorIds = [
    `primary-${suffix}`,
    `replacement-${suffix}`,
    `other-${suffix}`,
    `tenant-b-${suffix}`,
  ]
  const facilityIds: string[] = []
  const scheduleIds: string[] = []
  const overrideIds: string[] = []
  const patientIds: string[] = []
  const encounterIds: string[] = []

  try {
    await db.insert(user).values(
      doctorIds.map((id, index) => ({
        id,
        name: `Doctor ${index}`,
        email: `${id}@example.test`,
        emailVerified: true,
        role: 'dokter',
        satusehatOrganization: index === 3 ? 'B' : 'A',
        createdAt: now,
        updatedAt: now,
      })),
    )

    const [facilityA, facilityGigi, facilityB] = await db
      .insert(facilities)
      .values([
        { satusehatOrganization: 'A', identifier: 'POLI-UMUM', name: 'Umum A' },
        { satusehatOrganization: 'A', identifier: 'POLI-GIGI', name: 'Gigi A' },
        { satusehatOrganization: 'B', identifier: 'POLI-UMUM', name: 'Umum B' },
      ])
      .returning()
    facilityIds.push(facilityA.id, facilityGigi.id, facilityB.id)

    const createSchedule = async (
      doctorId: string,
      facility: typeof facilityA,
      date: string,
      sessionCode: string,
      startTime: string,
      endTime: string,
    ) => {
      const [schedule] = await db
        .insert(practitionerSchedules)
        .values({
          satusehatOrganization: facility.satusehatOrganization as 'A' | 'B',
          doctorId,
          doctorName:
            doctorIds.indexOf(doctorId) === 1 ? 'Replacement' : 'Doctor',
          facilityId: facility.id,
          facilityName: facility.name,
          facilityIdentifier: facility.identifier,
          dayOfWeek: convertDateToDayOfWeek(date),
          sessionLabel: sessionCode,
          sessionCode,
          startTime,
          endTime,
          quota: 20,
          status: 'active',
        })
        .returning()
      scheduleIds.push(schedule.id)
      return schedule
    }

    const replacedSchedule = await createSchedule(
      doctorIds[0],
      facilityA,
      today,
      'PAGI',
      '00:00',
      '24:00',
    )
    const otherDoctorSchedule = await createSchedule(
      doctorIds[2],
      facilityA,
      today,
      'SIANG',
      '00:00',
      '24:00',
    )
    const tenantBSchedule = await createSchedule(
      doctorIds[3],
      facilityB,
      today,
      'PAGI',
      '00:00',
      '24:00',
    )
    const selectedSchedule = await createSchedule(
      doctorIds[1],
      facilityGigi,
      tomorrowString,
      'SORE',
      '12:00',
      '13:00',
    )
    const [override] = await db
      .insert(scheduleOverrides)
      .values({
        satusehatOrganization: 'A',
        scheduleId: replacedSchedule.id,
        overrideDate: today,
        replacementDoctorId: doctorIds[1],
        replacementDoctorName: 'Replacement',
      })
      .returning()
    overrideIds.push(override.id)

    const createEncounter = async (
      schedule: typeof replacedSchedule,
      status: (typeof encounters.$inferInsert)['status'],
    ) => {
      const [patient] = await db
        .insert(patients)
        .values({
          satusehatOrganization: schedule.satusehatOrganization,
          nameText: `Queue patient ${patientIds.length}`,
          name: [{ text: `Queue patient ${patientIds.length}` }],
          identifier: [],
        })
        .returning()
      patientIds.push(patient.id)
      const [encounter] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: schedule.satusehatOrganization,
          patientId: patient.id,
          patientName: patient.nameText,
          queueNumber: `${schedule.sessionCode}-${encounterIds.length + 1}`,
          locationId: schedule.facilityId,
          locationName: schedule.facilityName,
          locationIdentifier: schedule.facilityIdentifier,
          practitionerId: schedule.doctorId,
          practitionerName: schedule.doctorName,
          status,
          bookingDate:
            schedule.id === selectedSchedule.id ? tomorrowString : today,
          sessionCode: schedule.sessionCode,
          scheduleId: schedule.id,
          periodStart: now,
        })
        .returning()
      encounterIds.push(encounter.id)
      return encounter
    }

    for (const status of [
      'planned',
      'arrived',
      'triaged',
      'in-progress',
      'finished',
    ] as const) {
      await createEncounter(replacedSchedule, status)
    }
    await createEncounter(otherDoctorSchedule, 'arrived')
    await createEncounter(tenantBSchedule, 'arrived')
    const futureEncounter = await createEncounter(selectedSchedule, 'planned')

    const activeQueue = await listDoctorQueue('A', doctorIds[1])
    expect(activeQueue.sessions.map((session) => session.id)).toEqual([
      replacedSchedule.id,
    ])
    expect(
      activeQueue.data.map((encounter) => encounter.status).sort(),
    ).toEqual(['arrived', 'finished', 'in-progress', 'planned', 'triaged'])

    const plannedEncounter = activeQueue.data.find(
      (encounter) => encounter.status === 'planned',
    )
    if (!plannedEncounter) throw new Error('Expected planned queue encounter')
    await expect(
      updateEncounterStatus('A', plannedEncounter.id, 'in-progress'),
    ).rejects.toMatchObject({ status: 409 })

    const filteredQueue = await listDoctorQueue('A', doctorIds[1], {
      date: tomorrowString,
      scheduleId: selectedSchedule.id,
      locationIdentifier: 'POLI-GIGI',
      status: 'planned',
    })
    expect(filteredQueue.data.map((encounter) => encounter.id)).toEqual([
      futureEncounter.id,
    ])

    const otherDoctorQueue = await listDoctorQueue('A', doctorIds[1], {
      date: today,
      scheduleId: otherDoctorSchedule.id,
    })
    expect(otherDoctorQueue.data).toEqual([])

    const crossTenantQueue = await listDoctorQueue('A', doctorIds[1], {
      date: today,
      scheduleId: tenantBSchedule.id,
    })
    expect(crossTenantQueue.data).toEqual([])
  } finally {
    if (encounterIds.length) {
      await db.delete(encounters).where(inArray(encounters.id, encounterIds))
    }
    if (overrideIds.length) {
      await db
        .delete(scheduleOverrides)
        .where(inArray(scheduleOverrides.id, overrideIds))
    }
    if (scheduleIds.length) {
      await db
        .delete(practitionerSchedules)
        .where(inArray(practitionerSchedules.id, scheduleIds))
    }
    if (patientIds.length) {
      await db.delete(patients).where(inArray(patients.id, patientIds))
    }
    await db
      .delete(user)
      .where(and(inArray(user.id, doctorIds), eq(user.role, 'dokter')))
    if (facilityIds.length) {
      await db.delete(facilities).where(inArray(facilities.id, facilityIds))
    }
  }
}, 30000)

import { expect, test } from 'bun:test'
import { inArray } from 'drizzle-orm'

import { db } from '#/db'
import {
  encounters,
  facilities,
  patients,
  practitionerSchedules,
  scheduleOverrides,
} from '#/db/schema'
import { convertDateToDayOfWeek } from '#/helpers/schedule-date.helper'
import { expireNoShowEncounters } from '#/services/no-show-expiration.service'

const bookingDate = '2030-01-02'
const cutoff = new Date('2030-01-02T05:00:00.000Z')

test('expires only planned encounters after effective tenant-local session end', async () => {
  const suffix = crypto.randomUUID()
  const facilityIds: string[] = []
  const scheduleIds: string[] = []
  const overrideIds: string[] = []
  const patientIds: string[] = []
  const encounterIds: string[] = []

  try {
    const [facilityA, facilityB] = await db
      .insert(facilities)
      .values([
        {
          satusehatOrganization: 'A',
          identifier: `NO-SHOW-A-${suffix}`,
          name: 'A',
        },
        {
          satusehatOrganization: 'B',
          identifier: `NO-SHOW-B-${suffix}`,
          name: 'B',
        },
      ])
      .returning()
    facilityIds.push(facilityA.id, facilityB.id)

    const cases = [
      {
        organization: 'A' as const,
        name: 'ended',
        endTime: '11:59',
        status: 'planned' as const,
      },
      {
        organization: 'A' as const,
        name: 'boundary',
        endTime: '12:00',
        status: 'planned' as const,
      },
      {
        organization: 'A' as const,
        name: 'future',
        endTime: '12:01',
        status: 'planned' as const,
      },
      {
        organization: 'A' as const,
        name: 'override-later',
        endTime: '11:00',
        status: 'planned' as const,
        overrideEndTime: '12:01',
      },
      {
        organization: 'A' as const,
        name: 'override-earlier',
        endTime: '12:30',
        status: 'planned' as const,
        overrideEndTime: '11:59',
      },
      {
        organization: 'A' as const,
        name: 'arrived',
        endTime: '11:00',
        status: 'arrived' as const,
      },
      {
        organization: 'A' as const,
        name: 'triaged',
        endTime: '11:00',
        status: 'triaged' as const,
      },
      {
        organization: 'A' as const,
        name: 'in-progress',
        endTime: '11:00',
        status: 'in-progress' as const,
      },
      {
        organization: 'A' as const,
        name: 'finished',
        endTime: '11:00',
        status: 'finished' as const,
      },
      {
        organization: 'B' as const,
        name: 'other-tenant',
        endTime: '11:00',
        status: 'planned' as const,
      },
    ]

    for (const [index, item] of cases.entries()) {
      const facility = item.organization === 'A' ? facilityA : facilityB
      const [schedule] = await db
        .insert(practitionerSchedules)
        .values({
          satusehatOrganization: item.organization,
          doctorId: `no-show-doctor-${suffix}`,
          doctorName: 'No-show test doctor',
          facilityId: facility.id,
          facilityName: facility.name,
          facilityIdentifier: facility.identifier,
          dayOfWeek: convertDateToDayOfWeek(bookingDate),
          sessionLabel: item.name,
          sessionCode: `${suffix.slice(0, 5)}-${index}`,
          startTime: '08:00',
          endTime: item.endTime,
        })
        .returning()
      scheduleIds.push(schedule.id)

      if ('overrideEndTime' in item && item.overrideEndTime) {
        const [override] = await db
          .insert(scheduleOverrides)
          .values({
            satusehatOrganization: item.organization,
            scheduleId: schedule.id,
            overrideDate: bookingDate,
            endTime: item.overrideEndTime,
          })
          .returning()
        overrideIds.push(override.id)
      }

      const [patient] = await db
        .insert(patients)
        .values({
          satusehatOrganization: item.organization,
          nameText: `${item.name}-${suffix}`,
          name: [{ text: `${item.name}-${suffix}` }],
          identifier: [],
        })
        .returning()
      patientIds.push(patient.id)

      const [encounter] = await db
        .insert(encounters)
        .values({
          satusehatOrganization: item.organization,
          patientId: patient.id,
          patientName: `${item.name}-${suffix}`,
          queueNumber: `NO-SHOW-${suffix}-${index}`,
          locationId: facility.id,
          locationName: facility.name,
          locationIdentifier: facility.identifier,
          status: item.status,
          encounterType: 'ambulatory',
          scheduleId: schedule.id,
          bookingDate,
          sessionCode: schedule.sessionCode,
        })
        .returning()
      encounterIds.push(encounter.id)
    }

    const rollback = new Error('Rollback no-show test transaction')
    try {
      await db.transaction(async (tx) => {
        await expireNoShowEncounters('A', cutoff, tx)

        const results = await tx
          .select({
            id: encounters.id,
            status: encounters.status,
            reason: encounters.cancellationReason,
          })
          .from(encounters)
          .where(inArray(encounters.id, encounterIds))
        const nameById = Object.fromEntries(
          encounterIds.map((id, index) => [id, cases[index].name]),
        )
        const byName = Object.fromEntries(
          results.map((result) => [nameById[result.id], result]),
        )

        expect(byName.ended.status).toBe('cancelled')
        expect(byName.ended.reason).toBe('Tidak Hadir / No Show')
        expect(byName['override-earlier'].status).toBe('cancelled')
        expect(byName.boundary.status).toBe('planned')
        expect(byName.future.status).toBe('planned')
        expect(byName['override-later'].status).toBe('planned')
        expect(byName.arrived.status).toBe('arrived')
        expect(byName.triaged.status).toBe('triaged')
        expect(byName['in-progress'].status).toBe('in-progress')
        expect(byName.finished.status).toBe('finished')
        expect(byName['other-tenant'].status).toBe('planned')

        throw rollback
      })
    } catch (error) {
      if (error !== rollback) throw error
    }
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
    if (facilityIds.length) {
      await db.delete(facilities).where(inArray(facilities.id, facilityIds))
    }
  }
}, 30000)

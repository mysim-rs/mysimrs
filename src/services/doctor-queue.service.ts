import { and, eq, inArray } from 'drizzle-orm'

import { db } from '#/db'
import { practitionerSchedules, scheduleOverrides } from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import type { SatusehatOrganization } from '#/config/account-seed'
import type {
  DoctorQueueFilters,
  DoctorQueueSession,
} from '#/types/doctor-queue'
import { listEncounters } from './encounter.service'

function currentTime(now: Date) {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

function isActiveSession(session: DoctorQueueSession, time: string) {
  return session.startTime <= time && time < session.endTime
}

export async function listDoctorQueue(
  organization: SatusehatOrganization,
  doctorId: string,
  filters: DoctorQueueFilters = {},
) {
  const now = new Date()
  const date = filters.date ?? formatDateString(now)
  logger.debug('doctor_queue.list_requested', {
    organization,
    doctorId,
    date,
    filters,
  })

  try {
    const schedules = await db
      .select()
      .from(practitionerSchedules)
      .where(
        and(
          eq(practitionerSchedules.satusehatOrganization, organization),
          eq(practitionerSchedules.dayOfWeek, convertDateToDayOfWeek(date)),
          eq(practitionerSchedules.status, 'active'),
        ),
      )

    const scheduleIds = schedules.map((schedule) => schedule.id)
    const overrides = scheduleIds.length
      ? await db
          .select()
          .from(scheduleOverrides)
          .where(
            and(
              eq(scheduleOverrides.satusehatOrganization, organization),
              eq(scheduleOverrides.overrideDate, date),
              inArray(scheduleOverrides.scheduleId, scheduleIds),
            ),
          )
      : []
    const overrideByScheduleId = new Map(
      overrides.map((override) => [override.scheduleId, override]),
    )
    const time = currentTime(now)
    const sessions: DoctorQueueSession[] = schedules
      .flatMap((schedule) => {
        const override = overrideByScheduleId.get(schedule.id)
        if (
          override?.isClosed ||
          (override?.replacementDoctorId ?? schedule.doctorId) !== doctorId
        ) {
          return []
        }

        const startTime = override?.startTime || schedule.startTime
        const endTime = override?.endTime || schedule.endTime
        return [
          {
            id: schedule.id,
            locationIdentifier: schedule.facilityIdentifier,
            locationName: schedule.facilityName,
            sessionCode: schedule.sessionCode,
            sessionLabel: schedule.sessionLabel,
            startTime,
            endTime,
            isActive:
              date === formatDateString(now) &&
              startTime <= time &&
              time < endTime,
          },
        ]
      })
      .sort((left, right) => left.startTime.localeCompare(right.startTime))

    let selectedSessions = sessions
    if (filters.locationIdentifier && filters.locationIdentifier !== 'ALL') {
      selectedSessions = selectedSessions.filter(
        (session) => session.locationIdentifier === filters.locationIdentifier,
      )
    }
    if (filters.scheduleId) {
      selectedSessions = selectedSessions.filter(
        (session) => session.id === filters.scheduleId,
      )
    }
    if (filters.sessionCode) {
      selectedSessions = selectedSessions.filter(
        (session) => session.sessionCode === filters.sessionCode,
      )
    }
    if (
      date === formatDateString(now) &&
      !filters.scheduleId &&
      !filters.sessionCode
    ) {
      selectedSessions = selectedSessions.filter((session) =>
        isActiveSession(session, time),
      )
    }

    const data = selectedSessions.length
      ? await listEncounters(organization, {
          date,
          encounterType: 'ambulatory',
          locationIdentifier: filters.locationIdentifier,
          patientId: filters.patientId,
          scheduleIds: selectedSessions.map((session) => session.id),
          status: filters.status,
        })
      : []

    logger.success('doctor_queue.list_completed', {
      organization,
      doctorId,
      date,
      sessionCount: sessions.length,
      encounterCount: data.length,
    })
    return { data, sessions }
  } catch (error) {
    logger.error('doctor_queue.list_failed', {
      organization,
      doctorId,
      date,
      error: error instanceof Error ? error.message : String(error),
    })
    throw error
  }
}

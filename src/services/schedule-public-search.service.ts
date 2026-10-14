// #SchedulePublicSearchService

import { and, eq, inArray, ne, sql } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { db } from '#/db'
import {
  encounters,
  practitionerSchedules,
  scheduleOverrides,
} from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
  getDayName,
} from '#/helpers/schedule-date.helper'
import { resolveLaymanSearchTerms } from '#/helpers/schedule-search.helper'
import { logger } from '#/lib/logger'
import type {
  DayOfWeek,
  PublicScheduleSearchQuery,
  PublicScheduleSearchResult,
} from '#/types/schedule'

export async function searchPublicSchedules(
  organization: SatusehatOrganization,
  query: PublicScheduleSearchQuery,
): Promise<PublicScheduleSearchResult[]> {
  logger.info('schedule.public_search_started', {
    organization,
    date: query.date,
    query: query.query || query.poli || query.specialization,
  })

  const dayOfWeek = convertDateToDayOfWeek(query.date)
  const formattedDate = formatDateString(query.date)
  const dayName = getDayName(dayOfWeek)

  const activeSchedules = await db
    .select()
    .from(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.satusehatOrganization, organization),
        eq(practitionerSchedules.status, 'active'),
        eq(practitionerSchedules.dayOfWeek, dayOfWeek),
      ),
    )
    .orderBy(practitionerSchedules.startTime)

  const overrides = await db
    .select()
    .from(scheduleOverrides)
    .where(
      and(
        eq(scheduleOverrides.satusehatOrganization, organization),
        eq(scheduleOverrides.overrideDate, formattedDate),
      ),
    )

  const overrideMap = new Map<string, (typeof overrides)[number]>()
  for (const ov of overrides) {
    overrideMap.set(ov.scheduleId, ov)
  }

  const effectiveSchedules = activeSchedules
    .filter((schedule) => {
      const override = overrideMap.get(schedule.id)
      if (override?.isClosed) {
        return false
      }
      return true
    })
    .map((schedule) => {
      const override = overrideMap.get(schedule.id)
      const isOverridden = Boolean(override)
      const isReplacement = Boolean(override?.replacementDoctorId)

      const effectiveStartTime = override?.startTime || schedule.startTime
      const effectiveEndTime = override?.endTime || schedule.endTime
      const effectiveDoctorId =
        override?.replacementDoctorId || schedule.doctorId
      const effectiveDoctorName =
        override?.replacementDoctorName || schedule.doctorName

      return {
        schedule,
        override,
        isOverridden,
        isReplacement,
        effectiveStartTime,
        effectiveEndTime,
        effectiveDoctorId,
        effectiveDoctorName,
      }
    })

  const rawSearchTerm = (
    query.query ||
    query.poli ||
    query.specialization ||
    ''
  ).trim()

  let filtered = effectiveSchedules
  if (rawSearchTerm) {
    const searchTerms = resolveLaymanSearchTerms(rawSearchTerm)

    filtered = effectiveSchedules.filter((item) => {
      const facName = item.schedule.facilityName.toLowerCase()
      const facId = item.schedule.facilityIdentifier.toLowerCase()
      const docName = item.effectiveDoctorName.toLowerCase()
      const originalDocName = item.schedule.doctorName.toLowerCase()
      const sessLabel = item.schedule.sessionLabel.toLowerCase()
      const sessCode = item.schedule.sessionCode.toLowerCase()

      return searchTerms.some(
        (term) =>
          facName.includes(term) ||
          facId.includes(term) ||
          docName.includes(term) ||
          originalDocName.includes(term) ||
          sessLabel.includes(term) ||
          sessCode.includes(term),
      )
    })
  }

  // Calculate real-time bookedQuota and remainingQuota from encounters
  const scheduleIds = filtered.map((item) => item.schedule.id)
  const bookedCountsMap = new Map<string, number>()

  if (scheduleIds.length > 0) {
    const bookedRows = await db
      .select({
        scheduleId: encounters.scheduleId,
        count: sql<number>`count(*)`,
      })
      .from(encounters)
      .where(
        and(
          eq(encounters.satusehatOrganization, organization),
          inArray(encounters.scheduleId, scheduleIds),
          eq(encounters.bookingDate, formattedDate),
          ne(encounters.status, 'cancelled'),
        ),
      )
      .groupBy(encounters.scheduleId)

    for (const row of bookedRows) {
      if (row.scheduleId) {
        bookedCountsMap.set(row.scheduleId, Number(row.count ?? 0))
      }
    }
  }

  const results: PublicScheduleSearchResult[] = filtered.map((item) => {
    const bookedQuota = bookedCountsMap.get(item.schedule.id) ?? 0
    const remainingQuota = Math.max(0, item.schedule.quota - bookedQuota)
    const isFull = remainingQuota <= 0

    return {
      id: item.schedule.id,
      satusehatOrganization: item.schedule.satusehatOrganization,
      doctor: {
        id: item.effectiveDoctorId,
        name: item.effectiveDoctorName,
      },
      poli: {
        id: item.schedule.facilityId,
        name: item.schedule.facilityName,
        identifier: item.schedule.facilityIdentifier,
      },
      session: {
        label: item.schedule.sessionLabel,
        code: item.schedule.sessionCode,
        startTime: item.effectiveStartTime,
        endTime: item.effectiveEndTime,
        quota: item.schedule.quota,
        bookedQuota,
        remainingQuota,
        isFull,
      },
      dayOfWeek: item.schedule.dayOfWeek as DayOfWeek,
      dayName,
      date: formattedDate,
      status: item.schedule.status as 'active' | 'inactive',
      isOverridden: item.isOverridden || undefined,
      isReplacement: item.isReplacement || undefined,
      originalDoctor: item.isReplacement
        ? {
            id: item.schedule.doctorId,
            name: item.schedule.doctorName,
          }
        : undefined,
    }
  })

  // Apply availableOnly filter if requested
  const finalResults = query.availableOnly
    ? results.filter((r) => !r.session.isFull)
    : results

  logger.success('schedule.public_search_completed', {
    organization,
    count: finalResults.length,
    dayOfWeek,
    dayName,
    date: formattedDate,
    availableOnly: query.availableOnly,
  })

  return finalResults
}

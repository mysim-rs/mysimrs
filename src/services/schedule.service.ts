import { and, eq } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { AUTHORIZED_SCHEDULE_ROLES } from '#/constants/schedule'
import { db } from '#/db'
import { facilities, practitionerSchedules, user } from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
  getDayName,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import type {
  CreateSchedulePayload,
  DayOfWeek,
  PractitionerSchedule,
  PublicScheduleSearchQuery,
  PublicScheduleSearchResult,
  UpdateSchedulePayload,
} from '#/types/schedule'

export class UnauthorizedScheduleError extends Error {
  status = 403
  constructor(message = 'Staf tidak berwenang tidak dapat mengubah jadwal') {
    super(message)
    this.name = 'UnauthorizedScheduleError'
  }
}

export class ScheduleNotFoundError extends Error {
  status = 404
  constructor(message = 'Jadwal dokter tidak ditemukan') {
    super(message)
    this.name = 'ScheduleNotFoundError'
  }
}

export function assertAuthorizedStaff(role?: string): void {
  if (!role || !(AUTHORIZED_SCHEDULE_ROLES as readonly string[]).includes(role)) {
    logger.warn('schedule.unauthorized_access_attempt', { role })
    throw new UnauthorizedScheduleError()
  }
}

export async function createSchedule(
  organization: SatusehatOrganization,
  payload: CreateSchedulePayload,
  userRole?: string,
): Promise<PractitionerSchedule> {
  assertAuthorizedStaff(userRole)

  logger.debug('schedule.create_requested', {
    organization,
    doctorId: payload.doctorId,
    facilityId: payload.facilityId,
    dayOfWeek: payload.dayOfWeek,
    sessionCode: payload.sessionCode,
  })

  if (payload.dayOfWeek < 1 || payload.dayOfWeek > 7) {
    throw new Error('Hari praktik harus berada pada rentang 1 (Senin) hingga 7 (Minggu)')
  }

  if (payload.quota <= 0) {
    throw new Error('Kuota sesi praktik minimal harus 1')
  }

  let doctorName = payload.doctorName
  if (!doctorName) {
    const docUser = await db
      .select({ name: user.name })
      .from(user)
      .where(and(eq(user.id, payload.doctorId), eq(user.satusehatOrganization, organization)))
      .limit(1)

    doctorName = docUser[0]?.name || 'Dokter Spesialis'
  }

  let facilityName = payload.facilityName
  let facilityIdentifier = payload.facilityIdentifier
  if (!facilityName || !facilityIdentifier) {
    const fac = await db
      .select({
        name: facilities.name,
        identifier: facilities.identifier,
      })
      .from(facilities)
      .where(
        and(
          eq(facilities.id, payload.facilityId),
          eq(facilities.satusehatOrganization, organization),
        ),
      )
      .limit(1)

    if (fac[0]) {
      facilityName = facilityName || fac[0].name
      facilityIdentifier = facilityIdentifier || fac[0].identifier
    } else {
      facilityName = facilityName || 'Poliklinik Rawat Jalan'
      facilityIdentifier = facilityIdentifier || 'POLI-UMUM'
    }
  }

  const [created] = await db
    .insert(practitionerSchedules)
    .values({
      satusehatOrganization: organization,
      doctorId: payload.doctorId,
      doctorName,
      facilityId: payload.facilityId,
      facilityName,
      facilityIdentifier,
      dayOfWeek: payload.dayOfWeek,
      sessionLabel: payload.sessionLabel,
      sessionCode: payload.sessionCode.toUpperCase(),
      startTime: payload.startTime,
      endTime: payload.endTime,
      quota: payload.quota,
      status: payload.status || 'active',
    })
    .returning()

  logger.success('schedule.created', {
    organization,
    scheduleId: created.id,
    doctorId: created.doctorId,
    facilityIdentifier: created.facilityIdentifier,
    dayOfWeek: created.dayOfWeek,
    sessionCode: created.sessionCode,
    quota: created.quota,
  })

  return {
    ...created,
    dayOfWeek: created.dayOfWeek as DayOfWeek,
    status: created.status as 'active' | 'inactive',
  }
}

export async function updateSchedule(
  organization: SatusehatOrganization,
  id: string,
  payload: UpdateSchedulePayload,
  userRole?: string,
): Promise<PractitionerSchedule> {
  assertAuthorizedStaff(userRole)

  logger.debug('schedule.update_requested', { organization, scheduleId: id })

  const existing = await db
    .select()
    .from(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.id, id),
        eq(practitionerSchedules.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  if (!existing[0]) {
    logger.warn('schedule.not_found_for_update', { organization, scheduleId: id })
    throw new ScheduleNotFoundError()
  }

  if (payload.dayOfWeek !== undefined && (payload.dayOfWeek < 1 || payload.dayOfWeek > 7)) {
    throw new Error('Hari praktik harus berada pada rentang 1 (Senin) hingga 7 (Minggu)')
  }

  if (payload.quota !== undefined && payload.quota <= 0) {
    throw new Error('Kuota sesi praktik minimal harus 1')
  }

  const updateData: Partial<typeof practitionerSchedules.$inferInsert> = {
    updatedAt: new Date(),
  }

  if (payload.doctorId !== undefined) updateData.doctorId = payload.doctorId
  if (payload.doctorName !== undefined) updateData.doctorName = payload.doctorName
  if (payload.facilityId !== undefined) updateData.facilityId = payload.facilityId
  if (payload.facilityName !== undefined) updateData.facilityName = payload.facilityName
  if (payload.facilityIdentifier !== undefined) {
    updateData.facilityIdentifier = payload.facilityIdentifier
  }
  if (payload.dayOfWeek !== undefined) updateData.dayOfWeek = payload.dayOfWeek
  if (payload.sessionLabel !== undefined) updateData.sessionLabel = payload.sessionLabel
  if (payload.sessionCode !== undefined) {
    updateData.sessionCode = payload.sessionCode.toUpperCase()
  }
  if (payload.startTime !== undefined) updateData.startTime = payload.startTime
  if (payload.endTime !== undefined) updateData.endTime = payload.endTime
  if (payload.quota !== undefined) updateData.quota = payload.quota
  if (payload.status !== undefined) updateData.status = payload.status

  const [updated] = await db
    .update(practitionerSchedules)
    .set(updateData)
    .where(
      and(
        eq(practitionerSchedules.id, id),
        eq(practitionerSchedules.satusehatOrganization, organization),
      ),
    )
    .returning()

  logger.success('schedule.updated', {
    organization,
    scheduleId: updated.id,
    doctorId: updated.doctorId,
    dayOfWeek: updated.dayOfWeek,
    sessionCode: updated.sessionCode,
    quota: updated.quota,
  })

  return {
    ...updated,
    dayOfWeek: updated.dayOfWeek as DayOfWeek,
    status: updated.status as 'active' | 'inactive',
  }
}

export async function deleteSchedule(
  organization: SatusehatOrganization,
  id: string,
  userRole?: string,
): Promise<{ success: boolean; deletedId: string }> {
  assertAuthorizedStaff(userRole)

  logger.debug('schedule.delete_requested', { organization, scheduleId: id })

  const existing = await db
    .select()
    .from(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.id, id),
        eq(practitionerSchedules.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  if (!existing[0]) {
    logger.warn('schedule.not_found_for_delete', { organization, scheduleId: id })
    throw new ScheduleNotFoundError()
  }

  await db
    .delete(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.id, id),
        eq(practitionerSchedules.satusehatOrganization, organization),
      ),
    )

  logger.success('schedule.deleted', { organization, scheduleId: id })

  return { success: true, deletedId: id }
}

export async function listSchedules(
  organization: SatusehatOrganization,
  filter?: {
    doctorId?: string
    facilityId?: string
    dayOfWeek?: number
    status?: string
  },
): Promise<PractitionerSchedule[]> {
  logger.debug('schedule.list_requested', { organization, filter })

  const conditions = [eq(practitionerSchedules.satusehatOrganization, organization)]

  if (filter?.doctorId) {
    conditions.push(eq(practitionerSchedules.doctorId, filter.doctorId))
  }
  if (filter?.facilityId) {
    conditions.push(eq(practitionerSchedules.facilityId, filter.facilityId))
  }
  if (filter?.dayOfWeek) {
    conditions.push(eq(practitionerSchedules.dayOfWeek, filter.dayOfWeek))
  }
  if (filter?.status) {
    conditions.push(eq(practitionerSchedules.status, filter.status))
  }

  const rows = await db
    .select()
    .from(practitionerSchedules)
    .where(and(...conditions))
    .orderBy(practitionerSchedules.dayOfWeek, practitionerSchedules.startTime)

  return rows.map((r) => ({
    ...r,
    dayOfWeek: r.dayOfWeek as DayOfWeek,
    status: r.status as 'active' | 'inactive',
  }))
}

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

  const rawSearchTerm = (query.query || query.poli || query.specialization || '').trim().toLowerCase()

  let filtered = activeSchedules
  if (rawSearchTerm) {
    const searchTerms = [rawSearchTerm]

    if (rawSearchTerm.includes('anak') || rawSearchTerm.includes('pediatri')) {
      searchTerms.push('anak', 'pediatri', 'sp.a')
    } else if (rawSearchTerm.includes('dalam') || rawSearchTerm.includes('internis')) {
      searchTerms.push('penyakit dalam', 'internis', 'sp.pd')
    } else if (
      rawSearchTerm.includes('kandungan') ||
      rawSearchTerm.includes('kebidanan') ||
      rawSearchTerm.includes('obgyn')
    ) {
      searchTerms.push('kebidanan', 'kandungan', 'obgyn', 'sp.og')
    } else if (rawSearchTerm.includes('gigi')) {
      searchTerms.push('gigi', 'drg')
    } else if (rawSearchTerm.includes('umum')) {
      searchTerms.push('umum')
    } else if (rawSearchTerm.includes('mata')) {
      searchTerms.push('mata', 'sp.m')
    }

    filtered = activeSchedules.filter((schedule) => {
      const facName = schedule.facilityName.toLowerCase()
      const facId = schedule.facilityIdentifier.toLowerCase()
      const docName = schedule.doctorName.toLowerCase()

      return searchTerms.some(
        (term) => facName.includes(term) || facId.includes(term) || docName.includes(term),
      )
    })
  }

  const results: PublicScheduleSearchResult[] = filtered.map((schedule) => ({
    id: schedule.id,
    satusehatOrganization: schedule.satusehatOrganization as SatusehatOrganization,
    doctor: {
      id: schedule.doctorId,
      name: schedule.doctorName,
    },
    poli: {
      id: schedule.facilityId,
      name: schedule.facilityName,
      identifier: schedule.facilityIdentifier,
    },
    session: {
      label: schedule.sessionLabel,
      code: schedule.sessionCode,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      quota: schedule.quota,
    },
    dayOfWeek: schedule.dayOfWeek as DayOfWeek,
    dayName,
    date: formattedDate,
    status: schedule.status as 'active' | 'inactive',
  }))

  logger.success('schedule.public_search_completed', {
    organization,
    count: results.length,
    dayOfWeek,
    dayName,
    date: formattedDate,
  })

  return results
}

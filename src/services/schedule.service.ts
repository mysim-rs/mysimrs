import { and, eq } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { AUTHORIZED_SCHEDULE_ROLES } from '#/constants/schedule'
import { db } from '#/db'
import {
  facilities,
  practitionerSchedules,
  scheduleOverrides,
  user,
} from '#/db/schema'
import {
  convertDateToDayOfWeek,
  formatDateString,
  getDayName,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import type {
  CreateScheduleOverridePayload,
  CreateSchedulePayload,
  DayOfWeek,
  PractitionerSchedule,
  PublicScheduleSearchQuery,
  PublicScheduleSearchResult,
  ScheduleOverride,
  UpdateScheduleOverridePayload,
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

export class ScheduleOverrideNotFoundError extends Error {
  status = 404
  constructor(message = 'Override jadwal tidak ditemukan') {
    super(message)
    this.name = 'ScheduleOverrideNotFoundError'
  }
}
export function assertAuthorizedStaff(role?: string): void {
  if (
    !role ||
    !(AUTHORIZED_SCHEDULE_ROLES as readonly string[]).includes(role)
  ) {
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
    throw new Error(
      'Hari praktik harus berada pada rentang 1 (Senin) hingga 7 (Minggu)',
    )
  }

  if (payload.quota <= 0) {
    throw new Error('Kuota sesi praktik minimal harus 1')
  }

  let doctorName = payload.doctorName
  if (!doctorName) {
    const docUser = await db
      .select({ name: user.name })
      .from(user)
      .where(
        and(
          eq(user.id, payload.doctorId),
          eq(user.satusehatOrganization, organization),
        ),
      )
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
    logger.warn('schedule.not_found_for_update', {
      organization,
      scheduleId: id,
    })
    throw new ScheduleNotFoundError()
  }

  if (
    payload.dayOfWeek !== undefined &&
    (payload.dayOfWeek < 1 || payload.dayOfWeek > 7)
  ) {
    throw new Error(
      'Hari praktik harus berada pada rentang 1 (Senin) hingga 7 (Minggu)',
    )
  }

  if (payload.quota !== undefined && payload.quota <= 0) {
    throw new Error('Kuota sesi praktik minimal harus 1')
  }

  const updateData: Partial<typeof practitionerSchedules.$inferInsert> = {
    updatedAt: new Date(),
  }

  if (payload.doctorId !== undefined) updateData.doctorId = payload.doctorId
  if (payload.doctorName !== undefined)
    updateData.doctorName = payload.doctorName
  if (payload.facilityId !== undefined)
    updateData.facilityId = payload.facilityId
  if (payload.facilityName !== undefined)
    updateData.facilityName = payload.facilityName
  if (payload.facilityIdentifier !== undefined) {
    updateData.facilityIdentifier = payload.facilityIdentifier
  }
  if (payload.dayOfWeek !== undefined) updateData.dayOfWeek = payload.dayOfWeek
  if (payload.sessionLabel !== undefined)
    updateData.sessionLabel = payload.sessionLabel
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
    logger.warn('schedule.not_found_for_delete', {
      organization,
      scheduleId: id,
    })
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

  const conditions = [
    eq(practitionerSchedules.satusehatOrganization, organization),
  ]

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
export async function createScheduleOverride(
  organization: SatusehatOrganization,
  payload: CreateScheduleOverridePayload,
  userRole?: string,
): Promise<ScheduleOverride> {
  assertAuthorizedStaff(userRole)

  const formattedDate = formatDateString(payload.overrideDate)

  logger.debug('schedule.override_create_requested', {
    organization,
    scheduleId: payload.scheduleId,
    overrideDate: formattedDate,
    isClosed: payload.isClosed,
  })

  const masterSchedules = await db
    .select()
    .from(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.id, payload.scheduleId),
        eq(practitionerSchedules.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  if (masterSchedules.length === 0) {
    logger.warn('schedule.override_master_not_found', {
      organization,
      scheduleId: payload.scheduleId,
    })
    throw new ScheduleNotFoundError(
      'Jadwal dokter tidak ditemukan pada tenant ini',
    )
  }

  let replacementDoctorName = payload.replacementDoctorName || null
  if (payload.replacementDoctorId) {
    const docUsers = await db
      .select({ id: user.id, name: user.name, role: user.role })
      .from(user)
      .where(
        and(
          eq(user.id, payload.replacementDoctorId),
          eq(user.satusehatOrganization, organization),
          eq(user.role, 'dokter'),
        ),
      )
      .limit(1)

    if (docUsers.length === 0) {
      logger.warn('schedule.override_invalid_replacement_doctor', {
        organization,
        replacementDoctorId: payload.replacementDoctorId,
      })
      throw new Error('Dokter pengganti wajib dokter pada tenant yang sama')
    }
    replacementDoctorName = payload.replacementDoctorName || docUsers[0].name
  }

  const existingOverrides = await db
    .select()
    .from(scheduleOverrides)
    .where(
      and(
        eq(scheduleOverrides.scheduleId, payload.scheduleId),
        eq(scheduleOverrides.overrideDate, formattedDate),
        eq(scheduleOverrides.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  if (existingOverrides.length > 0) {
    const existingOverride = existingOverrides[0]
    const [updated] = await db
      .update(scheduleOverrides)
      .set({
        isClosed: payload.isClosed ?? existingOverride.isClosed,
        startTime:
          payload.startTime !== undefined
            ? payload.startTime
            : existingOverride.startTime,
        endTime:
          payload.endTime !== undefined
            ? payload.endTime
            : existingOverride.endTime,
        replacementDoctorId:
          payload.replacementDoctorId !== undefined
            ? payload.replacementDoctorId
            : existingOverride.replacementDoctorId,
        replacementDoctorName:
          payload.replacementDoctorId !== undefined
            ? replacementDoctorName
            : existingOverride.replacementDoctorName,
        reason:
          payload.reason !== undefined
            ? payload.reason
            : existingOverride.reason,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(scheduleOverrides.id, existingOverride.id),
          eq(scheduleOverrides.satusehatOrganization, organization),
        ),
      )
      .returning()

    logger.success('schedule.override_updated_via_upsert', {
      organization,
      overrideId: updated.id,
      scheduleId: updated.scheduleId,
      overrideDate: updated.overrideDate,
      isClosed: updated.isClosed,
    })

    return updated
  }

  const [created] = await db
    .insert(scheduleOverrides)
    .values({
      satusehatOrganization: organization,
      scheduleId: payload.scheduleId,
      overrideDate: formattedDate,
      isClosed: payload.isClosed ?? false,
      startTime: payload.startTime ?? null,
      endTime: payload.endTime ?? null,
      replacementDoctorId: payload.replacementDoctorId ?? null,
      replacementDoctorName,
      reason: payload.reason ?? null,
    })
    .returning()

  logger.success('schedule.override_created', {
    organization,
    overrideId: created.id,
    scheduleId: created.scheduleId,
    overrideDate: created.overrideDate,
    isClosed: created.isClosed,
  })

  return created
}

export async function updateScheduleOverride(
  organization: SatusehatOrganization,
  id: string,
  payload: UpdateScheduleOverridePayload,
  userRole?: string,
): Promise<ScheduleOverride> {
  assertAuthorizedStaff(userRole)

  logger.debug('schedule.override_update_requested', {
    organization,
    overrideId: id,
  })

  const existings = await db
    .select()
    .from(scheduleOverrides)
    .where(
      and(
        eq(scheduleOverrides.id, id),
        eq(scheduleOverrides.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  if (existings.length === 0) {
    logger.warn('schedule.override_not_found_for_update', {
      organization,
      overrideId: id,
    })
    throw new ScheduleOverrideNotFoundError()
  }

  let replacementDoctorName = payload.replacementDoctorName
  if (payload.replacementDoctorId) {
    const docUsers = await db
      .select({ id: user.id, name: user.name, role: user.role })
      .from(user)
      .where(
        and(
          eq(user.id, payload.replacementDoctorId),
          eq(user.satusehatOrganization, organization),
          eq(user.role, 'dokter'),
        ),
      )
      .limit(1)

    if (docUsers.length === 0) {
      logger.warn('schedule.override_invalid_replacement_doctor', {
        organization,
        replacementDoctorId: payload.replacementDoctorId,
      })
      throw new Error('Dokter pengganti wajib dokter pada tenant yang sama')
    }
    replacementDoctorName = replacementDoctorName || docUsers[0].name
  }

  const updateData: Partial<typeof scheduleOverrides.$inferInsert> = {
    updatedAt: new Date(),
  }

  if (payload.isClosed !== undefined) updateData.isClosed = payload.isClosed
  if (payload.startTime !== undefined) updateData.startTime = payload.startTime
  if (payload.endTime !== undefined) updateData.endTime = payload.endTime
  if (payload.replacementDoctorId !== undefined) {
    updateData.replacementDoctorId = payload.replacementDoctorId
    updateData.replacementDoctorName = replacementDoctorName ?? null
  }
  if (payload.reason !== undefined) updateData.reason = payload.reason

  const [updated] = await db
    .update(scheduleOverrides)
    .set(updateData)
    .where(
      and(
        eq(scheduleOverrides.id, id),
        eq(scheduleOverrides.satusehatOrganization, organization),
      ),
    )
    .returning()

  logger.success('schedule.override_updated', {
    organization,
    overrideId: updated.id,
    scheduleId: updated.scheduleId,
    isClosed: updated.isClosed,
  })

  return updated
}

export async function deleteScheduleOverride(
  organization: SatusehatOrganization,
  id: string,
  userRole?: string,
): Promise<{ success: boolean; deletedId: string }> {
  assertAuthorizedStaff(userRole)

  logger.debug('schedule.override_delete_requested', {
    organization,
    overrideId: id,
  })

  const existings = await db
    .select()
    .from(scheduleOverrides)
    .where(
      and(
        eq(scheduleOverrides.id, id),
        eq(scheduleOverrides.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  if (existings.length === 0) {
    logger.warn('schedule.override_not_found_for_delete', {
      organization,
      overrideId: id,
    })
    throw new ScheduleOverrideNotFoundError()
  }

  await db
    .delete(scheduleOverrides)
    .where(
      and(
        eq(scheduleOverrides.id, id),
        eq(scheduleOverrides.satusehatOrganization, organization),
      ),
    )

  logger.success('schedule.override_deleted', { organization, overrideId: id })

  return { success: true, deletedId: id }
}

export async function listScheduleOverrides(
  organization: SatusehatOrganization,
  filter?: {
    scheduleId?: string
    overrideDate?: string
  },
): Promise<ScheduleOverride[]> {
  logger.debug('schedule.override_list_requested', { organization, filter })

  const conditions = [eq(scheduleOverrides.satusehatOrganization, organization)]

  if (filter?.scheduleId) {
    conditions.push(eq(scheduleOverrides.scheduleId, filter.scheduleId))
  }
  if (filter?.overrideDate) {
    conditions.push(
      eq(scheduleOverrides.overrideDate, formatDateString(filter.overrideDate)),
    )
  }

  const rows = await db
    .select()
    .from(scheduleOverrides)
    .where(and(...conditions))
    .orderBy(scheduleOverrides.overrideDate)

  return rows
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
  )
    .trim()
    .toLowerCase()

  let filtered = effectiveSchedules
  if (rawSearchTerm) {
    const searchTerms = [rawSearchTerm]

    if (rawSearchTerm.includes('anak') || rawSearchTerm.includes('pediatri')) {
      searchTerms.push('anak', 'pediatri', 'sp.a')
    } else if (
      rawSearchTerm.includes('dalam') ||
      rawSearchTerm.includes('internis')
    ) {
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

  const results: PublicScheduleSearchResult[] = filtered.map((item) => ({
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

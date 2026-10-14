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
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import type {
  CreateScheduleOverridePayload,
  CreateSchedulePayload,
  DayOfWeek,
  PractitionerSchedule,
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

export { searchPublicSchedules } from './schedule-public-search.service'

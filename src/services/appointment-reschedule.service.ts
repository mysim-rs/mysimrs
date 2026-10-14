import { and, eq, sql } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { db } from '#/db'
import { practitionerSchedules, scheduleOverrides } from '#/db/schema'
import { validateBookingDateRange } from '#/helpers/booking-date.helper'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import { PublicRescheduleError } from '#/types/appointment-reschedule'
import type { PublicRescheduleInput } from '#/types/appointment-reschedule'
import {
  persistRescheduledAppointment,
  reserveRescheduleQueueNumber,
  verifyOriginalAppointment,
} from './appointment-reschedule-persistence'

export async function reschedulePublicAppointment(
  organization: SatusehatOrganization,
  input: PublicRescheduleInput,
) {
  logger.info('appointment.reschedule_requested', { organization })
  const bookingDate = formatDateString(input.targetBookingDate)
  const dateRange = validateBookingDateRange(bookingDate)
  if (!dateRange.valid) {
    logger.warn('appointment.reschedule_date_invalid', { organization })
    throw new PublicRescheduleError(
      dateRange.error ?? 'Tanggal booking tidak valid',
      400,
    )
  }

  const targetRows = await db
    .select()
    .from(practitionerSchedules)
    .where(
      and(
        eq(practitionerSchedules.id, input.targetScheduleId),
        eq(practitionerSchedules.satusehatOrganization, organization),
        eq(practitionerSchedules.status, 'active'),
      ),
    )
    .limit(1)
  const target = targetRows.at(0)
  if (!target || target.dayOfWeek !== convertDateToDayOfWeek(bookingDate)) {
    logger.warn('appointment.reschedule_target_unavailable', { organization })
    throw new PublicRescheduleError('Sesi tujuan tidak tersedia', 409)
  }

  const targetOverride = await db
    .select()
    .from(scheduleOverrides)
    .where(
      and(
        eq(scheduleOverrides.scheduleId, target.id),
        eq(scheduleOverrides.overrideDate, bookingDate),
        eq(scheduleOverrides.satusehatOrganization, organization),
      ),
    )
    .limit(1)
    .then((rows) => rows.at(0))
  if (targetOverride?.isClosed) {
    logger.warn('appointment.reschedule_target_closed', { organization })
    throw new PublicRescheduleError('Sesi tujuan tidak tersedia', 409)
  }

  const { replacement, previousEncounterId } = await db.transaction(
    async (tx) => {
      const lockKeys = [
        `booking:${organization}:${target.id}:${bookingDate}`,
        `reschedule:${organization}:${input.encounterId}`,
      ].sort()
      for (const lockKey of lockKeys) {
        await tx.execute(
          sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
        )
      }

      const old = await verifyOriginalAppointment(tx, organization, input)
      const queueNumber = await reserveRescheduleQueueNumber(
        tx,
        organization,
        target,
        bookingDate,
        old.id,
      )
      const savedEncounter = await persistRescheduledAppointment(
        tx,
        organization,
        target,
        targetOverride,
        bookingDate,
        old,
        queueNumber,
      )
      return { replacement: savedEncounter, previousEncounterId: old.id }
    },
  )

  logger.success('appointment.rescheduled', {
    organization,
    previousEncounterId,
    encounterId: replacement.id,
    queueNumber: replacement.queueNumber,
  })
  return replacement
}

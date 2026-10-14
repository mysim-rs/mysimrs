import { and, asc, eq, gte, isNotNull, sql } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { APPOINTMENT_RESCHEDULE_MINIMUM_NOTICE_MS } from '#/constants/booking'
import { db } from '#/db'
import type { DbTransaction } from '#/db'
import {
  encounters,
  practitionerSchedules,
  scheduleOverrides,
} from '#/db/schema'
import { validateBookingDateRange } from '#/helpers/booking-date.helper'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import { AppointmentRescheduleError } from '#/types/appointment-reschedule'
import type {
  PublicRescheduleInput,
  RescheduleActor,
  StaffRescheduleInput,
} from '#/types/appointment-reschedule'
import {
  persistRescheduledAppointment,
  reserveRescheduleQueueNumber,
  verifyOriginalAppointment,
  verifyStaffAppointment,
} from './appointment-reschedule-persistence'

type RescheduleIdentifiers = Pick<
  StaffRescheduleInput,
  'encounterId' | 'targetScheduleId' | 'targetBookingDate'
>

type OriginalAppointmentVerifier = (
  tx: DbTransaction,
) => Promise<typeof encounters.$inferSelect>

async function rescheduleAppointment(
  organization: SatusehatOrganization,
  input: RescheduleIdentifiers,
  actor: RescheduleActor,
  verifyOriginal: OriginalAppointmentVerifier,
) {
  const bookingDate = formatDateString(input.targetBookingDate)
  const dateRange = validateBookingDateRange(bookingDate)
  if (!dateRange.valid) {
    logger.warn('appointment.reschedule_date_invalid', { organization })
    throw new AppointmentRescheduleError(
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
    throw new AppointmentRescheduleError('Sesi tujuan tidak tersedia', 409)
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
    throw new AppointmentRescheduleError('Sesi tujuan tidak tersedia', 409)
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

      const old = await verifyOriginal(tx)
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
        actor,
      )
      return { replacement: savedEncounter, previousEncounterId: old.id }
    },
  )

  logger.success('appointment.rescheduled', {
    organization,
    actorType: actor.type,
    ...(actor.type === 'staff' ? { actorId: actor.userId } : {}),
    previousEncounterId,
    encounterId: replacement.id,
    queueNumber: replacement.queueNumber,
  })
  return replacement
}

export async function reschedulePublicAppointment(
  organization: SatusehatOrganization,
  input: PublicRescheduleInput,
) {
  logger.info('appointment.reschedule_requested', {
    organization,
    actorType: 'patient',
  })
  return rescheduleAppointment(organization, input, { type: 'patient' }, (tx) =>
    verifyOriginalAppointment(tx, organization, input),
  )
}

export async function rescheduleStaffAppointment(
  organization: SatusehatOrganization,
  input: StaffRescheduleInput,
  staffUserId: string,
) {
  logger.info('appointment.reschedule_requested', {
    organization,
    actorType: 'staff',
    actorId: staffUserId,
  })
  return rescheduleAppointment(
    organization,
    input,
    { type: 'staff', userId: staffUserId },
    (tx) => verifyStaffAppointment(tx, organization, input.encounterId),
  )
}

export async function listStaffReschedulableAppointments(
  organization: SatusehatOrganization,
) {
  return db
    .select({
      id: encounters.id,
      patientName: encounters.patientName,
      queueNumber: encounters.queueNumber,
      locationName: encounters.locationName,
      practitionerName: encounters.practitionerName,
      periodStart: encounters.periodStart,
      bookingDate: encounters.bookingDate,
      scheduleId: encounters.scheduleId,
    })
    .from(encounters)
    .where(
      and(
        eq(encounters.satusehatOrganization, organization),
        eq(encounters.status, 'planned'),
        eq(encounters.encounterType, 'ambulatory'),
        isNotNull(encounters.scheduleId),
        isNotNull(encounters.bookingDate),
        gte(
          encounters.periodStart,
          new Date(Date.now() + APPOINTMENT_RESCHEDULE_MINIMUM_NOTICE_MS),
        ),
      ),
    )
    .orderBy(asc(encounters.periodStart))
}

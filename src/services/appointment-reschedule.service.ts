import { and, eq, ne, sql } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { getPoliklinikByIdentifier } from '#/config/poliklinik'
import { db } from '#/db'
import {
  encounters,
  encounterQueueSequences,
  patients,
  practitionerSchedules,
  scheduleOverrides,
} from '#/db/schema'
import { validateBookingDateRange } from '#/helpers/booking-date.helper'
import { formatSessionQueueCode } from '#/helpers/queue-number.helper'
import {
  convertDateToDayOfWeek,
  formatDateString,
} from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'

export type PublicRescheduleInput = {
  nik: string
  birthDate: string
  queueNumber: string
  encounterId: string
  targetScheduleId: string
  targetBookingDate: string
}

export class PublicRescheduleError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'PublicRescheduleError'
  }
}

const invalidVerification = () =>
  new PublicRescheduleError('Data verifikasi tidak cocok', 403)

export async function reschedulePublicAppointment(
  organization: SatusehatOrganization,
  input: PublicRescheduleInput,
) {
  logger.info('appointment.reschedule_requested', { organization })
  const bookingDate = formatDateString(input.targetBookingDate)
  const dateRange = validateBookingDateRange(bookingDate)
  if (!dateRange.valid) {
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
    throw new PublicRescheduleError('Sesi tujuan tidak tersedia', 409)
  }

  return db.transaction(async (tx) => {
    const lockKeys = [
      `booking:${organization}:${target.id}:${bookingDate}`,
      `reschedule:${organization}:${input.encounterId}`,
    ].sort()
    for (const lockKey of lockKeys) {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`)
    }

    const oldRows = await tx
      .select()
      .from(encounters)
      .where(
        and(
          eq(encounters.id, input.encounterId),
          eq(encounters.satusehatOrganization, organization),
        ),
      )
      .for('update')
      .limit(1)
    const old = oldRows.at(0)
    if (!old) {
      logger.warn('appointment.reschedule_verification_failed', {
        organization,
      })
      throw invalidVerification()
    }

    const patientRows = await tx
      .select({ nik: patients.nik, birthDate: patients.birthDate })
      .from(patients)
      .where(
        and(
          eq(patients.id, old.patientId),
          eq(patients.satusehatOrganization, organization),
        ),
      )
      .limit(1)
    const patient = patientRows.at(0)
    if (
      !patient ||
      patient.nik !== input.nik ||
      patient.birthDate !== input.birthDate ||
      old.queueNumber !== input.queueNumber
    ) {
      logger.warn('appointment.reschedule_verification_failed', {
        organization,
      })
      throw invalidVerification()
    }

    if (old.status !== 'planned' || !old.scheduleId || !old.bookingDate) {
      throw new PublicRescheduleError('Kunjungan tidak dapat dipindahkan', 409)
    }
    if (old.periodStart.getTime() - Date.now() < 3 * 60 * 60 * 1000) {
      throw new PublicRescheduleError(
        'Pemindahan hanya dapat dilakukan paling lambat tiga jam sebelum sesi',
        409,
      )
    }

    const slotCount = await tx
      .select({ count: sql<number>`count(*)` })
      .from(encounters)
      .where(
        and(
          eq(encounters.satusehatOrganization, organization),
          eq(encounters.scheduleId, target.id),
          eq(encounters.bookingDate, bookingDate),
          ne(encounters.status, 'cancelled'),
          ne(encounters.id, old.id),
        ),
      )
    if (Number(slotCount[0]?.count ?? 0) >= target.quota) {
      throw new PublicRescheduleError('Kuota sesi tujuan telah penuh', 409)
    }

    const oldQueueRows = await tx
      .select({ queueNumber: encounters.queueNumber })
      .from(encounters)
      .where(
        and(
          eq(encounters.satusehatOrganization, organization),
          eq(encounters.locationIdentifier, target.facilityIdentifier),
          eq(encounters.bookingDate, bookingDate),
          eq(encounters.sessionCode, target.sessionCode),
        ),
      )
    const maxUsed = oldQueueRows.reduce((max, row) => {
      const suffix = Number(row.queueNumber.match(/-(\d+)$/)?.[1] || 0)
      return Math.max(max, suffix)
    }, 0)
    const [sequence] = await tx
      .insert(encounterQueueSequences)
      .values({
        satusehatOrganization: organization,
        locationIdentifier: target.facilityIdentifier,
        bookingDate,
        sessionCode: target.sessionCode,
        lastSequence: maxUsed + 1,
      })
      .onConflictDoUpdate({
        target: [
          encounterQueueSequences.satusehatOrganization,
          encounterQueueSequences.locationIdentifier,
          encounterQueueSequences.bookingDate,
          encounterQueueSequences.sessionCode,
        ],
        set: {
          lastSequence: sql`GREATEST(${encounterQueueSequences.lastSequence} + 1, ${maxUsed + 1})`,
          updatedAt: new Date(),
        },
      })
      .returning({ lastSequence: encounterQueueSequences.lastSequence })

    const cancelled = await tx
      .update(encounters)
      .set({
        status: 'cancelled',
        cancellationReason: 'Rescheduled by patient',
        updatedAt: new Date(),
      })
      .where(and(eq(encounters.id, old.id), eq(encounters.status, 'planned')))
      .returning({ id: encounters.id })
    if (!cancelled.length) {
      throw new PublicRescheduleError('Kunjungan tidak dapat dipindahkan', 409)
    }

    const location =
      getPoliklinikByIdentifier(organization, target.facilityIdentifier) ||
      getPoliklinikByIdentifier(target.facilityIdentifier)
    const [replacement] = await tx
      .insert(encounters)
      .values({
        satusehatOrganization: organization,
        patientId: old.patientId,
        patientSatusehatId: old.patientSatusehatId,
        patientName: old.patientName,
        patientNik: old.patientNik,
        queueNumber: formatSessionQueueCode(
          target.facilityIdentifier,
          target.sessionCode,
          sequence.lastSequence,
        ),
        locationId: location?.locationId || target.facilityId,
        locationName: location?.name || target.facilityName,
        locationIdentifier: target.facilityIdentifier,
        practitionerId: targetOverride?.replacementDoctorId || target.doctorId,
        practitionerName:
          targetOverride?.replacementDoctorName || target.doctorName,
        scheduleId: target.id,
        bookingDate,
        sessionCode: target.sessionCode,
        sessionLabel: target.sessionLabel,
        status: 'planned',
        periodStart: new Date(
          `${bookingDate}T${targetOverride?.startTime || target.startTime}:00`,
        ),
        complaint: old.complaint,
        rescheduledFromId: old.id,
      })
      .returning()

    logger.success('appointment.rescheduled', {
      organization,
      previousEncounterId: old.id,
      encounterId: replacement.id,
      queueNumber: replacement.queueNumber,
    })
    return replacement
  })
}

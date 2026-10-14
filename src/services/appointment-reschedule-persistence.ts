import { and, eq, ne, sql } from 'drizzle-orm'

import type { SatusehatOrganization } from '#/config/account-seed'
import { getPoliklinikByIdentifier } from '#/config/poliklinik'
import { APPOINTMENT_RESCHEDULE_MINIMUM_NOTICE_MS } from '#/constants/booking'
import type { DbTransaction } from '#/db'
import { encounters, encounterQueueSequences, patients } from '#/db/schema'
import type { practitionerSchedules, scheduleOverrides } from '#/db/schema'
import { formatSessionQueueCode } from '#/helpers/queue-number.helper'
import { logger } from '#/lib/logger'
import { AppointmentRescheduleError } from '#/types/appointment-reschedule'

import type {
  PublicRescheduleInput,
  RescheduleActor,
} from '#/types/appointment-reschedule'

const invalidVerification = () =>
  new AppointmentRescheduleError('Data verifikasi tidak cocok', 403)

function assertAppointmentCanBeRescheduled(
  organization: SatusehatOrganization,
  old: typeof encounters.$inferSelect,
) {
  if (old.status !== 'planned' || !old.scheduleId || !old.bookingDate) {
    logger.warn('appointment.reschedule_ineligible_status', { organization })
    throw new AppointmentRescheduleError(
      'Kunjungan tidak dapat dipindahkan',
      409,
    )
  }
  if (
    old.periodStart.getTime() - Date.now() <
    APPOINTMENT_RESCHEDULE_MINIMUM_NOTICE_MS
  ) {
    logger.warn('appointment.reschedule_window_expired', { organization })
    throw new AppointmentRescheduleError(
      'Pemindahan hanya dapat dilakukan paling lambat tiga jam sebelum sesi',
      409,
    )
  }
}

export async function verifyOriginalAppointment(
  tx: DbTransaction,
  organization: SatusehatOrganization,
  input: PublicRescheduleInput,
): Promise<typeof encounters.$inferSelect> {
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
    logger.warn('appointment.reschedule_verification_failed', { organization })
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
    logger.warn('appointment.reschedule_verification_failed', { organization })
    throw invalidVerification()
  }

  assertAppointmentCanBeRescheduled(organization, old)

  return old
}

export async function verifyStaffAppointment(
  tx: DbTransaction,
  organization: SatusehatOrganization,
  encounterId: string,
): Promise<typeof encounters.$inferSelect> {
  const oldRows = await tx
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )
    .for('update')
    .limit(1)
  const old = oldRows.at(0)
  if (!old) {
    logger.warn('appointment.reschedule_encounter_not_found', { organization })
    throw new AppointmentRescheduleError(
      'Kunjungan tidak dapat dipindahkan',
      404,
    )
  }

  assertAppointmentCanBeRescheduled(organization, old)
  return old
}

export async function reserveRescheduleQueueNumber(
  tx: DbTransaction,
  organization: SatusehatOrganization,
  target: typeof practitionerSchedules.$inferSelect,
  bookingDate: string,
  oldEncounterId: string,
) {
  const slotCount = await tx
    .select({ count: sql<number>`count(*)` })
    .from(encounters)
    .where(
      and(
        eq(encounters.satusehatOrganization, organization),
        eq(encounters.scheduleId, target.id),
        eq(encounters.bookingDate, bookingDate),
        ne(encounters.status, 'cancelled'),
        ne(encounters.id, oldEncounterId),
      ),
    )
  if (Number(slotCount[0]?.count ?? 0) >= target.quota) {
    logger.warn('appointment.reschedule_quota_full', {
      organization,
      scheduleId: target.id,
    })
    throw new AppointmentRescheduleError('Kuota sesi tujuan telah penuh', 409)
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

  return formatSessionQueueCode(
    target.facilityIdentifier,
    target.sessionCode,
    sequence.lastSequence,
  )
}

export async function persistRescheduledAppointment(
  tx: DbTransaction,
  organization: SatusehatOrganization,
  target: typeof practitionerSchedules.$inferSelect,
  targetOverride: typeof scheduleOverrides.$inferSelect | undefined,
  bookingDate: string,
  old: typeof encounters.$inferSelect,
  queueNumber: string,
  actor: RescheduleActor,
) {
  const cancelled = await tx
    .update(encounters)
    .set({
      status: 'cancelled',
      cancellationReason:
        actor.type === 'staff'
          ? `Rescheduled by staff (${actor.userId})`
          : 'Rescheduled by patient',
      updatedAt: new Date(),
    })
    .where(and(eq(encounters.id, old.id), eq(encounters.status, 'planned')))
    .returning({ id: encounters.id })
  if (!cancelled.length) {
    throw new AppointmentRescheduleError(
      'Kunjungan tidak dapat dipindahkan',
      409,
    )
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
      queueNumber,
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

  return replacement
}

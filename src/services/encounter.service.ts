import { and, asc, desc, eq, gte, inArray, isNotNull, ne, or, sql } from 'drizzle-orm'
import { z } from 'zod'

import { getSatusehatCredentials } from '#/config/account-seed'
import { getPoliklinikByIdentifier } from '#/config/poliklinik'
import { db } from '#/db'
import {
  encounterQueueSequences,
  encounters,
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
import {
  BookingDateOutOfRangeError,
  BookingValidationError,
  CrossTenantBookingError,
  HardQuotaExceededError,
  PracticeSessionClosedError,
  ScheduleMismatchError,
} from '#/types/booking'
import { ScheduleNotFoundError } from './schedule.service'
import {
  createSatusehatCondition,
  createSatusehatEncounter,
  createSatusehatMedication,
  createSatusehatMedicationDispense,
  createSatusehatMedicationRequest,
  createSatusehatObservation,
  createSatusehatServiceRequest,
  updateSatusehatEncounter,
  updateSatusehatMedicationRequest,
} from './satusehat.service'

import type { SatusehatOrganization } from '#/config/account-seed'

export const createEncounterSchema = z.object({
  patientId: z.string().uuid(),
  encounterType: z
    .enum(['ambulatory', 'inpatient', 'emergency'])
    .optional()
    .default('ambulatory'),
  locationIdentifier: z.string().optional(),
  complaint: z.string().optional(),
  examinationTime: z.string().optional(),
  practitionerId: z.string().optional(),
  practitionerName: z.string().optional(),
  // Scheduling and booking fields
  scheduleId: z.string().uuid().optional(),
  bookingDate: z.string().optional(),
  scheduledDate: z.string().optional(),
  ward: z.string().optional(),
  room: z.string().optional(),
  actionDetails: z.record(z.string(), z.unknown()).optional(),
})

export type CreateEncounterPayload = z.input<typeof createEncounterSchema>

export const assessmentSchema = z.object({
  sistole: z.number().optional(),
  diastole: z.number().optional(),
  heartRate: z.number().optional(),
  temperature: z.number().optional(),
  respiratoryRate: z.number().optional(),
  diagnosis: z.string().optional(),
  diagnosisCode: z.string().optional(),
  notes: z.string().optional(),
})

export const doctorAssessmentInputSchema = z.object({
  encounterId: z.string().uuid(),
  assessment: assessmentSchema,
  actionType: z
    .enum([
      'rujukan_internal',
      'rujukan_eksternal',
      'penunjang',
      'rawat_inap',
      'resep_obat',
      'none',
    ])
    .default('none'),
  actionDetails: z.record(z.string(), z.unknown()).optional(),
})

export type DoctorAssessmentInput = z.infer<typeof doctorAssessmentInputSchema>

export async function listEncounters(
  organization: SatusehatOrganization,
  filters: {
    locationIdentifier?: string
    status?: (typeof encounters.$inferSelect)['status']
    date?: string
    sessionCode?: string
    scheduleIds?: string[]
    encounterType?: 'ambulatory' | 'inpatient'
    ward?: string
    patientId?: string
    pharmacyQueue?: boolean
    pharmacyStatus?: string
    incomingReferrals?: boolean
    referralStatus?: string
  } = {},
) {
  const conditions = []

  // If filtering for incoming referrals (e.g., in RS B Administrasi Rujukan screen)
  if (filters.incomingReferrals) {
    conditions.push(
      eq(encounters.referralType, 'eksternal'),
      or(
        eq(encounters.referralTargetHospital, organization),
        sql`${encounters.referralTargetHospital} ILIKE '%RS B%'`,
        sql`${encounters.referralTargetHospital} = 'B'`,
      ),
    )
  } else {
    conditions.push(eq(encounters.satusehatOrganization, organization))
  }

  // Filter for pharmacy queue: has prescription / actionType = 'resep_obat'
  if (filters.pharmacyQueue) {
    conditions.push(
      or(
        eq(encounters.actionType, 'resep_obat'),
        isNotNull(encounters.prescription),
      ),
    )
  }

  if (filters.pharmacyStatus && filters.pharmacyStatus !== 'ALL') {
    conditions.push(eq(encounters.pharmacyStatus, filters.pharmacyStatus))
  }

  if (filters.referralStatus && filters.referralStatus !== 'ALL') {
    conditions.push(eq(encounters.referralStatus, filters.referralStatus))
  }

  // Automatically filter out finished encounters older than 24 hours (unless specifically queried)
  if (
    !filters.patientId &&
    !filters.status &&
    !filters.incomingReferrals &&
    !filters.scheduleIds
  ) {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
    conditions.push(
      or(
        and(
          ne(encounters.status, 'finished'),
          or(
            sql`${encounters.pharmacyStatus} IS NULL`,
            ne(encounters.pharmacyStatus, 'completed'),
          ),
        ),
        gte(encounters.updatedAt, twentyFourHoursAgo),
      ),
    )
  }

  if (filters.encounterType) {
    conditions.push(eq(encounters.encounterType, filters.encounterType))
  }

  if (filters.ward && filters.ward !== 'ALL') {
    conditions.push(eq(encounters.ward, filters.ward))
  }

  if (filters.locationIdentifier && filters.locationIdentifier !== 'ALL') {
    conditions.push(eq(encounters.locationIdentifier, filters.locationIdentifier))
  }

  if (filters.date) {
    conditions.push(eq(encounters.bookingDate, filters.date))
  }

  if (filters.sessionCode) {
    conditions.push(eq(encounters.sessionCode, filters.sessionCode))
  }

  if (filters.scheduleIds) {
    conditions.push(inArray(encounters.scheduleId, filters.scheduleIds))
  }

  if (filters.status) {
    conditions.push(eq(encounters.status, filters.status))
  }

  if (filters.patientId) {
    conditions.push(eq(encounters.patientId, filters.patientId))
  }

  return db
    .select({
      id: encounters.id,
      resourceType: encounters.resourceType,
      satusehatOrganization: encounters.satusehatOrganization,
      satusehatId: encounters.satusehatId,
      patientId: encounters.patientId,
      patientSatusehatId: encounters.patientSatusehatId,
      patientName: encounters.patientName,
      patientNik: encounters.patientNik,
      queueNumber: encounters.queueNumber,
      locationId: encounters.locationId,
      locationName: encounters.locationName,
      locationIdentifier: encounters.locationIdentifier,
      practitionerId: encounters.practitionerId,
      practitionerName: encounters.practitionerName,
      status: encounters.status,
      complaint: encounters.complaint,
      periodStart: encounters.periodStart,
      periodEnd: encounters.periodEnd,
      encounterType: encounters.encounterType,
      ward: encounters.ward,
      room: encounters.room,
      assessment: encounters.assessment,
      actionType: encounters.actionType,
      actionDetails: encounters.actionDetails,
      satusehatObservationIds: encounters.satusehatObservationIds,
      satusehatConditionId: encounters.satusehatConditionId,
      satusehatMedicationRequestId: encounters.satusehatMedicationRequestId,
      satusehatServiceRequestId: encounters.satusehatServiceRequestId,
      // Pharmacy fields
      prescription: encounters.prescription,
      pharmacyQueueNumber: encounters.pharmacyQueueNumber,
      pharmacyStatus: encounters.pharmacyStatus,
      pharmacyIssueMessage: encounters.pharmacyIssueMessage,
      pharmacyIssueAt: encounters.pharmacyIssueAt,
      pharmacyPreparedAt: encounters.pharmacyPreparedAt,
      pharmacyDispensedAt: encounters.pharmacyDispensedAt,
      // Referral fields
      referralType: encounters.referralType,
      referralStatus: encounters.referralStatus,
      referralTargetHospital: encounters.referralTargetHospital,
      referralTargetLocation: encounters.referralTargetLocation,
      referralTargetLocationName: encounters.referralTargetLocationName,
      referralSchedule: encounters.referralSchedule,
      referralReason: encounters.referralReason,
      referralRejectionReason: encounters.referralRejectionReason,
      referralProcessedAt: encounters.referralProcessedAt,
      referralProcessedBy: encounters.referralProcessedBy,
      referralAcceptedEncounterId: encounters.referralAcceptedEncounterId,
      createdAt: encounters.createdAt,
      updatedAt: encounters.updatedAt,
      // Patient Demographics
      patientBirthDate: patients.birthDate,
      patientGender: patients.gender,
      patientHealthHistory: patients.healthHistory,
      patientAllergyHistory: patients.allergyHistory,
    })
    .from(encounters)
    .leftJoin(patients, eq(encounters.patientId, patients.id))
    .where(and(...conditions))
    .orderBy(
      filters.pharmacyQueue
        ? asc(encounters.pharmacyQueueNumber)
        : asc(encounters.queueNumber),
      desc(encounters.createdAt),
    )
}

export async function getPatientEncountersHistory(
  organization: SatusehatOrganization,
  patientId: string,
) {
  return db
    .select({
      id: encounters.id,
      resourceType: encounters.resourceType,
      satusehatOrganization: encounters.satusehatOrganization,
      satusehatId: encounters.satusehatId,
      patientId: encounters.patientId,
      patientSatusehatId: encounters.patientSatusehatId,
      patientName: encounters.patientName,
      patientNik: encounters.patientNik,
      queueNumber: encounters.queueNumber,
      locationId: encounters.locationId,
      locationName: encounters.locationName,
      locationIdentifier: encounters.locationIdentifier,
      practitionerId: encounters.practitionerId,
      practitionerName: encounters.practitionerName,
      status: encounters.status,
      complaint: encounters.complaint,
      periodStart: encounters.periodStart,
      periodEnd: encounters.periodEnd,
      encounterType: encounters.encounterType,
      ward: encounters.ward,
      room: encounters.room,
      assessment: encounters.assessment,
      actionType: encounters.actionType,
      actionDetails: encounters.actionDetails,
      satusehatObservationIds: encounters.satusehatObservationIds,
      satusehatConditionId: encounters.satusehatConditionId,
      satusehatMedicationRequestId: encounters.satusehatMedicationRequestId,
      satusehatServiceRequestId: encounters.satusehatServiceRequestId,
      prescription: encounters.prescription,
      pharmacyQueueNumber: encounters.pharmacyQueueNumber,
      pharmacyStatus: encounters.pharmacyStatus,
      pharmacyIssueMessage: encounters.pharmacyIssueMessage,
      pharmacyIssueAt: encounters.pharmacyIssueAt,
      pharmacyDispensedAt: encounters.pharmacyDispensedAt,
      createdAt: encounters.createdAt,
      updatedAt: encounters.updatedAt,
      // Patient Demographics
      patientBirthDate: patients.birthDate,
      patientGender: patients.gender,
      patientHealthHistory: patients.healthHistory,
      patientAllergyHistory: patients.allergyHistory,
    })
    .from(encounters)
    .leftJoin(patients, eq(encounters.patientId, patients.id))
    .where(
      and(
        eq(encounters.satusehatOrganization, organization),
        eq(encounters.patientId, patientId),
      ),
    )
    .orderBy(desc(encounters.createdAt))
}


export async function generateQueueNumber(
  organization: SatusehatOrganization,
  locationIdentifier: string,
): Promise<string> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(encounters)
    .where(
      and(
        eq(encounters.satusehatOrganization, organization),
        eq(encounters.locationIdentifier, locationIdentifier),
        sql`${encounters.createdAt} >= ${today}`,
      ),
    )

  const count = Number(countResult[0]?.count ?? 0) + 1
  return String(count).padStart(3, '0')
}

export async function generatePharmacyQueueNumber(
  organization: SatusehatOrganization,
  isRanap = false,
): Promise<string> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(encounters)
    .where(
      and(
        eq(encounters.satusehatOrganization, organization),
        isNotNull(encounters.pharmacyQueueNumber),
        sql`${encounters.createdAt} >= ${today}`,
        isRanap
          ? sql`${encounters.pharmacyQueueNumber} LIKE '%-R'`
          : sql`${encounters.pharmacyQueueNumber} NOT LIKE '%-R'`,
      ),
    )

  const count = Number(countResult[0]?.count ?? 0) + 1
  const padded = String(count).padStart(3, '0')
  return isRanap ? `${padded}-R` : padded
}

export async function createEncounter(
  organization: SatusehatOrganization,
  payload: CreateEncounterPayload,
) {
  logger.debug('encounter.create_requested', {
    organization,
    patientId: payload.patientId,
    encounterType: payload.encounterType || 'ambulatory',
    scheduleId: payload.scheduleId,
    bookingDate: payload.bookingDate || payload.scheduledDate,
    locationIdentifier: payload.locationIdentifier,
  })

  const [patient] = await db
    .select()
    .from(patients)
    .where(
      and(
        eq(patients.id, payload.patientId),
        eq(patients.satusehatOrganization, organization),
      ),
    )

  if (!patient) {
    logger.warn('encounter.patient_not_found', {
      organization,
      patientId: payload.patientId,
    })
    throw new Error('Patient not found in this organization')
  }

  const isOutpatient = !payload.encounterType || payload.encounterType === 'ambulatory'

  if (isOutpatient) {
    // Outpatient schedule-bound booking validation
    const rawBookingDate = payload.bookingDate || payload.scheduledDate
    if (!rawBookingDate) {
      logger.warn('encounter.booking_date_missing', { organization })
      throw new BookingValidationError(
        'Tanggal booking (bookingDate) wajib diisi untuk kunjungan rawat jalan',
      )
    }

    const targetBookingDate = formatDateString(rawBookingDate)
    const dateCheck = validateBookingDateRange(targetBookingDate)
    if (!dateCheck.valid) {
      logger.warn('encounter.booking_date_invalid', {
        organization,
        targetBookingDate,
        error: dateCheck.error,
      })
      throw new BookingDateOutOfRangeError(dateCheck.error)
    }

    let schedule: typeof practitionerSchedules.$inferSelect | undefined

    if (payload.scheduleId) {
      const scheduleRows = await db
        .select()
        .from(practitionerSchedules)
        .where(eq(practitionerSchedules.id, payload.scheduleId))
        .limit(1)

      if (scheduleRows.length === 0) {
        logger.warn('encounter.schedule_not_found', {
          organization,
          scheduleId: payload.scheduleId,
        })
        throw new ScheduleNotFoundError('Jadwal dokter tidak ditemukan')
      }

      schedule = scheduleRows[0]
      if (schedule.satusehatOrganization !== organization) {
        logger.warn('encounter.cross_tenant_booking_blocked', {
          requestOrg: organization,
          scheduleOrg: schedule.satusehatOrganization,
          scheduleId: payload.scheduleId,
        })
        throw new CrossTenantBookingError('Booking lintas tenant tidak diizinkan')
      }
    } else if (payload.locationIdentifier) {
      const targetDay = convertDateToDayOfWeek(targetBookingDate)
      const matchedSchedules = await db
        .select()
        .from(practitionerSchedules)
        .where(
          and(
            eq(practitionerSchedules.satusehatOrganization, organization),
            eq(practitionerSchedules.facilityIdentifier, payload.locationIdentifier),
            eq(practitionerSchedules.dayOfWeek, targetDay),
            eq(practitionerSchedules.status, 'active'),
          ),
        )
        .orderBy(practitionerSchedules.startTime)
        .limit(1)

      if (matchedSchedules.length === 0) {
        logger.warn('encounter.schedule_lookup_failed', {
          organization,
          locationIdentifier: payload.locationIdentifier,
          targetDay,
        })
        throw new ScheduleNotFoundError(
          'Jadwal dokter tidak ditemukan untuk poliklinik dan tanggal tersebut',
        )
      }
      schedule = matchedSchedules[0]
    } else {
      throw new BookingValidationError(
        'scheduleId atau locationIdentifier wajib diisi untuk kunjungan rawat jalan',
      )
    }

    // Validate schedule matches day of week of bookingDate
    const expectedDayOfWeek = convertDateToDayOfWeek(targetBookingDate)
    if (schedule.dayOfWeek !== expectedDayOfWeek) {
      logger.warn('encounter.schedule_day_mismatch', {
        scheduleDay: schedule.dayOfWeek,
        expectedDay: expectedDayOfWeek,
        targetBookingDate,
      })
      throw new ScheduleMismatchError(
        'Tanggal booking tidak sesuai dengan hari praktik jadwal dokter',
      )
    }

    // Check schedule override for that date
    const overrides = await db
      .select()
      .from(scheduleOverrides)
      .where(
        and(
          eq(scheduleOverrides.scheduleId, schedule.id),
          eq(scheduleOverrides.overrideDate, targetBookingDate),
          eq(scheduleOverrides.satusehatOrganization, organization),
        ),
      )
      .limit(1)

    const override = overrides[0]
    if (override?.isClosed) {
      logger.warn('encounter.practice_session_closed', {
        organization,
        scheduleId: schedule.id,
        date: targetBookingDate,
      })
      throw new PracticeSessionClosedError(
        'Sesi praktik dokter ditutup pada tanggal yang dipilih',
      )
    }

    const effectiveDoctorId = override?.replacementDoctorId || schedule.doctorId
    const effectiveDoctorName = override?.replacementDoctorName || schedule.doctorName
    const effectiveStartTime = override?.startTime || schedule.startTime
    const poliklinik =
      getPoliklinikByIdentifier(organization, schedule.facilityIdentifier) ||
      getPoliklinikByIdentifier(schedule.facilityIdentifier)

    const locationId = poliklinik?.locationId || schedule.facilityId
    const locationName = poliklinik?.name || schedule.facilityName
    const locationIdentifier = schedule.facilityIdentifier

    const credentials = getSatusehatCredentials(organization)
    const periodStart = new Date(`${targetBookingDate}T${effectiveStartTime}:00`)

    // Atomic lock, hard quota check, and unique queue sequence generation
    return await db.transaction(async (tx) => {
      const lockKey = `booking:${organization}:${schedule!.id}:${targetBookingDate}`
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`)

      // Check active quota
      const activeCountResult = await tx
        .select({ count: sql<number>`count(*)` })
        .from(encounters)
        .where(
          and(
            eq(encounters.satusehatOrganization, organization),
            eq(encounters.scheduleId, schedule!.id),
            eq(encounters.bookingDate, targetBookingDate),
            ne(encounters.status, 'cancelled'),
          ),
        )

      const currentActive = Number(activeCountResult[0]?.count ?? 0)
      if (currentActive >= schedule!.quota) {
        logger.warn('encounter.hard_quota_exceeded', {
          organization,
          scheduleId: schedule!.id,
          targetBookingDate,
          quota: schedule!.quota,
          currentActive,
        })
        throw new HardQuotaExceededError('Kuota sesi praktik dokter telah penuh')
      }

      // Determine max sequence ever existing in encounters to safely initialize
      const existingEncounters = await tx
        .select({ queueNumber: encounters.queueNumber })
        .from(encounters)
        .where(
          and(
            eq(encounters.satusehatOrganization, organization),
            eq(encounters.locationIdentifier, locationIdentifier),
            eq(encounters.bookingDate, targetBookingDate),
            eq(encounters.sessionCode, schedule!.sessionCode),
          ),
        )

      let maxExisting = 0
      for (const row of existingEncounters) {
        const match = row.queueNumber.match(/-(\d+)$/)
        if (match) {
          const seq = Number(match[1])
          if (seq > maxExisting) maxExisting = seq
        }
      }

      const [seqRecord] = await tx
        .insert(encounterQueueSequences)
        .values({
          satusehatOrganization: organization,
          locationIdentifier,
          bookingDate: targetBookingDate,
          sessionCode: schedule!.sessionCode,
          lastSequence: maxExisting + 1,
        })
        .onConflictDoUpdate({
          target: [
            encounterQueueSequences.satusehatOrganization,
            encounterQueueSequences.locationIdentifier,
            encounterQueueSequences.bookingDate,
            encounterQueueSequences.sessionCode,
          ],
          set: {
            lastSequence: sql`GREATEST(${encounterQueueSequences.lastSequence} + 1, ${maxExisting + 1})`,
            updatedAt: new Date(),
          },
        })
        .returning({ lastSequence: encounterQueueSequences.lastSequence })

      const queueNumber = formatSessionQueueCode(
        locationIdentifier,
        schedule!.sessionCode,
        seqRecord.lastSequence,
      )

      let satusehatEncounterId: string | null = null
      let satusehatLastSyncedAt: Date | null = null
      let fhirMeta: Record<string, unknown> | null = null

      if (patient.satusehatId) {
        try {
          const fhirPayload: Record<string, unknown> = {
            resourceType: 'Encounter',
            status: 'arrived',
            class: {
              system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
              code: 'AMB',
              display: 'ambulatory',
            },
            subject: {
              reference: `Patient/${patient.satusehatId}`,
              display: patient.nameText,
            },
            period: {
              start: periodStart.toISOString(),
            },
            location: [
              {
                location: {
                  reference: `Location/${locationId}`,
                  display: locationName,
                },
              },
            ],
            statusHistory: [
              {
                status: 'arrived',
                period: {
                  start: periodStart.toISOString(),
                },
              },
            ],
            serviceProvider: {
              reference: `Organization/${credentials.organizationId}`,
            },
            identifier: [
              {
                system: `http://sys-ids.kemkes.go.id/encounter/${credentials.organizationId}`,
                value: `${locationIdentifier}-${queueNumber}`,
              },
            ],
            participant: [
              {
                type: [
                  {
                    coding: [
                      {
                        system:
                          'http://terminology.hl7.org/CodeSystem/v3-ParticipationType',
                        code: 'ATND',
                        display: 'attender',
                      },
                    ],
                  },
                ],
                individual: {
                  reference: `Practitioner/${effectiveDoctorId}`,
                  display: effectiveDoctorName,
                },
              },
            ],
            ...(payload.complaint
              ? {
                  reasonCode: [
                    {
                      text: payload.complaint,
                    },
                  ],
                }
              : {}),
          }

          const remoteRes = await createSatusehatEncounter(
            organization,
            fhirPayload,
          )
          if (remoteRes.body.id && typeof remoteRes.body.id === 'string') {
            satusehatEncounterId = remoteRes.body.id
            satusehatLastSyncedAt = new Date()
            fhirMeta = (remoteRes.body.meta as Record<string, unknown>) ?? null
          }
        } catch (syncError) {
          logger.warn('encounter.satusehat_sync_failed_saved_locally', {
            organization,
            error:
              syncError instanceof Error
                ? syncError.message
                : String(syncError),
          })
        }
      }

      const [savedEncounter] = await tx
        .insert(encounters)
        .values({
          satusehatOrganization: organization,
          satusehatId: satusehatEncounterId,
          patientId: patient.id,
          patientSatusehatId: patient.satusehatId,
          patientName: patient.nameText,
          patientNik: patient.nik,
          queueNumber,
          locationId,
          locationName,
          locationIdentifier,
          practitionerId: effectiveDoctorId,
          practitionerName: effectiveDoctorName,
          scheduleId: schedule!.id,
          bookingDate: targetBookingDate,
          sessionCode: schedule!.sessionCode,
          sessionLabel: schedule!.sessionLabel,
          status: 'planned',
          periodStart,
          complaint: payload.complaint ?? null,
          meta: fhirMeta,
          satusehatLastSyncedAt,
        })
        .returning()

      logger.success('encounter.booking_created', {
        organization,
        encounterId: savedEncounter.id,
        scheduleId: schedule!.id,
        queueNumber,
        bookingDate: targetBookingDate,
        sessionCode: schedule!.sessionCode,
        effectiveDoctor: effectiveDoctorName,
      })

      return savedEncounter
    })
  }

  // Non-outpatient visits (inpatient, emergency, etc.) - kunjungan non-rawat-jalan tidak rusak
  const targetLocationIdentifier = payload.locationIdentifier || 'WARD-MELATI'
  const poliklinik =
    getPoliklinikByIdentifier(organization, targetLocationIdentifier) ||
    getPoliklinikByIdentifier(targetLocationIdentifier)

  const locationId = poliklinik?.locationId || 'loc-inpatient'
  const locationName = poliklinik?.name || payload.ward || 'Rawat Inap'
  const queueNumber = await generateQueueNumber(organization, targetLocationIdentifier)

  const examinationDate = payload.examinationTime
    ? new Date(payload.examinationTime)
    : new Date()

  const [savedEncounter] = await db
    .insert(encounters)
    .values({
      satusehatOrganization: organization,
      patientId: patient.id,
      patientSatusehatId: patient.satusehatId,
      patientName: patient.nameText,
      patientNik: patient.nik,
      queueNumber,
      locationId,
      locationName,
      locationIdentifier: targetLocationIdentifier,
      encounterType: payload.encounterType,
      ward: payload.ward ?? null,
      room: payload.room ?? null,
      actionDetails: payload.actionDetails ?? null,
      complaint: payload.complaint ?? null,
      practitionerId: payload.practitionerId ?? null,
      practitionerName: payload.practitionerName ?? null,
      status: 'arrived',
      periodStart: examinationDate,
    })
    .returning()

  logger.success('encounter.non_ambulatory_created', {
    organization,
    encounterId: savedEncounter.id,
    encounterType: payload.encounterType,
    queueNumber,
  })

  return savedEncounter
}

export class EncounterNotReadyError extends Error {
  status = 409
}

function assertEncounterCanBeCalled(encounter: typeof encounters.$inferSelect) {
  if (encounter.status !== 'planned') return

  logger.warn('encounter.unattended_call_blocked', {
    organization: encounter.satusehatOrganization,
    encounterId: encounter.id,
    status: encounter.status,
  })
  throw new EncounterNotReadyError(
    'Pasien belum hadir dan belum dapat dipanggil',
  )
}

export async function updateEncounterStatus(
  organization: SatusehatOrganization,
  encounterId: string,
  status: (typeof encounters.$inferSelect)['status'],
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter not found')
  }

  if (status === 'in-progress') {
    assertEncounterCanBeCalled(encounter)
  }
  const now = new Date()
  const periodEnd = status === 'finished' || status === 'cancelled' ? now : encounter.periodEnd

  // Sync update to SATUSEHAT if remote id exists
  if (encounter.satusehatId) {
    try {
      const credentials = getSatusehatCredentials(organization)
      const updatePayload: Record<string, unknown> = {
        resourceType: 'Encounter',
        id: encounter.satusehatId,
        status,
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: 'AMB',
          display: 'ambulatory',
        },
        subject: {
          reference: `Patient/${encounter.patientSatusehatId}`,
          display: encounter.patientName,
        },
        period: {
          start: encounter.periodStart.toISOString(),
          ...(periodEnd ? { end: periodEnd.toISOString() } : {}),
        },
        location: [
          {
            location: {
              reference: `Location/${encounter.locationId}`,
              display: encounter.locationName,
            },
          },
        ],
        participant: [
          {
            type: [
              {
                coding: [
                  {
                    system:
                      'http://terminology.hl7.org/CodeSystem/v3-ParticipationType',
                    code: 'ATND',
                    display: 'attender',
                  },
                ],
              },
            ],
            individual: {
              reference: `Practitioner/${encounter.practitionerId ?? 'N10000001'}`,
              display: encounter.practitionerName ?? 'Dokter Bronsig',
            },
          },
        ],
        serviceProvider: {
          reference: `Organization/${credentials.organizationId}`,
        },
        identifier: [
          {
            system: `http://sys-ids.kemkes.go.id/encounter/${credentials.organizationId}`,
            value: `${encounter.locationIdentifier}-${encounter.queueNumber}`,
          },
        ],
      }

      await updateSatusehatEncounter(organization, encounter.satusehatId, updatePayload)
    } catch (syncError) {
      logger.warn('encounter.update_satusehat_sync_failed', {
        encounterId,
        error: syncError instanceof Error ? syncError.message : String(syncError),
      })
    }
  }

  const [updated] = await db
    .update(encounters)
    .set({
      status,
      periodEnd,
      satusehatLastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  return updated
}

export async function submitDoctorAssessment(
  organization: SatusehatOrganization,
  payload: DoctorAssessmentInput,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, payload.encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter not found')
  }

  const [patient] = await db
    .select()
    .from(patients)
    .where(
      and(
        eq(patients.id, encounter.patientId),
        eq(patients.satusehatOrganization, organization),
      ),
    )

  if (!patient) {
    throw new Error('Patient not found')
  }

  const credentials = getSatusehatCredentials(organization)
  const obsIds: string[] = []
  let satusehatConditionId: string | null = null
  let satusehatMedicationRequestId: string | null = null
  let satusehatServiceRequestId: string | null = null
  let createdInpatientEncounter: typeof encounters.$inferSelect | null = null

  // 1. If patient & encounter have SATUSEHAT IDs, create Observations & Condition
  if (patient.satusehatId && encounter.satusehatId) {
    const practitionerRef = `Practitioner/${encounter.practitionerId ?? 'N10000001'}`
    const nowIso = new Date().toISOString()

    try {
      // 1a. Blood Pressure Observation
      if (payload.assessment.sistole && payload.assessment.diastole) {
        const bpObs = {
          resourceType: 'Observation',
          status: 'final',
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/observation-category',
                  code: 'vital-signs',
                  display: 'Vital Signs',
                },
              ],
            },
          ],
          code: {
            coding: [
              {
                system: 'http://loinc.org',
                code: '85354-9',
                display: 'Blood pressure panel with all children optional',
              },
            ],
            text: 'Tekanan Darah',
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          effectiveDateTime: nowIso,
          issued: nowIso,
          performer: [
            {
              reference: practitionerRef,
              display: encounter.practitionerName ?? 'Dokter Pemeriksa',
            },
          ],
          component: [
            {
              code: {
                coding: [
                  {
                    system: 'http://loinc.org',
                    code: '8480-6',
                    display: 'Systolic blood pressure',
                  },
                ],
              },
              valueQuantity: {
                value: payload.assessment.sistole,
                unit: 'mm[Hg]',
                system: 'http://unitsofmeasure.org',
                code: 'mm[Hg]',
              },
            },
            {
              code: {
                coding: [
                  {
                    system: 'http://loinc.org',
                    code: '8462-4',
                    display: 'Diastolic blood pressure',
                  },
                ],
              },
              valueQuantity: {
                value: payload.assessment.diastole,
                unit: 'mm[Hg]',
                system: 'http://unitsofmeasure.org',
                code: 'mm[Hg]',
              },
            },
          ],
        }
        const res = await createSatusehatObservation(organization, bpObs)
        if (res.body.id && typeof res.body.id === 'string') {
          obsIds.push(res.body.id)
        }
      }

      // 1b. Heart Rate Observation
      if (payload.assessment.heartRate) {
        const hrObs = {
          resourceType: 'Observation',
          status: 'final',
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/observation-category',
                  code: 'vital-signs',
                  display: 'Vital Signs',
                },
              ],
            },
          ],
          code: {
            coding: [
              {
                system: 'http://loinc.org',
                code: '8867-4',
                display: 'Heart rate',
              },
            ],
            text: 'Denyut Nadi',
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          effectiveDateTime: nowIso,
          issued: nowIso,
          performer: [
            {
              reference: practitionerRef,
              display: encounter.practitionerName ?? 'Dokter Pemeriksa',
            },
          ],
          valueQuantity: {
            value: payload.assessment.heartRate,
            unit: 'beats/minute',
            system: 'http://unitsofmeasure.org',
            code: '/min',
          },
        }
        const res = await createSatusehatObservation(organization, hrObs)
        if (res.body.id && typeof res.body.id === 'string') {
          obsIds.push(res.body.id)
        }
      }

      // 1c. Temperature Observation
      if (payload.assessment.temperature) {
        const tempObs = {
          resourceType: 'Observation',
          status: 'final',
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/observation-category',
                  code: 'vital-signs',
                  display: 'Vital Signs',
                },
              ],
            },
          ],
          code: {
            coding: [
              {
                system: 'http://loinc.org',
                code: '8310-5',
                display: 'Body temperature',
              },
            ],
            text: 'Suhu Tubuh',
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          effectiveDateTime: nowIso,
          issued: nowIso,
          performer: [
            {
              reference: practitionerRef,
              display: encounter.practitionerName ?? 'Dokter Pemeriksa',
            },
          ],
          valueQuantity: {
            value: payload.assessment.temperature,
            unit: 'Cel',
            system: 'http://unitsofmeasure.org',
            code: 'Cel',
          },
        }
        const res = await createSatusehatObservation(organization, tempObs)
        if (res.body.id && typeof res.body.id === 'string') {
          obsIds.push(res.body.id)
        }
      }

      // 1d. Respiratory Rate Observation
      if (payload.assessment.respiratoryRate) {
        const respObs = {
          resourceType: 'Observation',
          status: 'final',
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/observation-category',
                  code: 'vital-signs',
                  display: 'Vital Signs',
                },
              ],
            },
          ],
          code: {
            coding: [
              {
                system: 'http://loinc.org',
                code: '9279-1',
                display: 'Respiratory rate',
              },
            ],
            text: 'Laju Pernapasan',
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          effectiveDateTime: nowIso,
          issued: nowIso,
          performer: [
            {
              reference: practitionerRef,
              display: encounter.practitionerName ?? 'Dokter Pemeriksa',
            },
          ],
          valueQuantity: {
            value: payload.assessment.respiratoryRate,
            unit: 'breaths/minute',
            system: 'http://unitsofmeasure.org',
            code: '/min',
          },
        }
        const res = await createSatusehatObservation(organization, respObs)
        if (res.body.id && typeof res.body.id === 'string') {
          obsIds.push(res.body.id)
        }
      }

      // 1d. Condition (Diagnosis)
      if (payload.assessment.diagnosis) {
        const condPayload = {
          resourceType: 'Condition',
          clinicalStatus: {
            coding: [
              {
                system:
                  'http://terminology.hl7.org/CodeSystem/condition-clinical',
                code: 'active',
                display: 'Active',
              },
            ],
          },
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/condition-category',
                  code: 'encounter-diagnosis',
                  display: 'Encounter Diagnosis',
                },
              ],
            },
          ],
          code: {
            coding: payload.assessment.diagnosisCode
              ? [
                  {
                    system: 'http://hl7.org/fhir/sid/icd-10',
                    code: payload.assessment.diagnosisCode,
                    display: payload.assessment.diagnosis,
                  },
                ]
              : undefined,
            text: payload.assessment.diagnosis,
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
        }
        const condRes = await createSatusehatCondition(organization, condPayload)
        if (condRes.body.id && typeof condRes.body.id === 'string') {
          satusehatConditionId = condRes.body.id
        }
      }

      // 1e. Medication & MedicationRequest (Resep Obat)
      if (payload.actionType === 'resep_obat' && payload.actionDetails?.prescription) {
        const prescriptionText = String(payload.actionDetails.prescription)
        const prescriptionId = `RX-${encounter.queueNumber || '001'}-${Date.now()}`
        let medicationId: string | null = null

        try {
          const medPayload = {
            resourceType: 'Medication',
            meta: {
              profile: [
                'https://fhir.kemkes.go.id/r4/StructureDefinition/Medication',
              ],
            },
            identifier: [
              {
                system: `http://sys-ids.kemkes.go.id/medication/${credentials.organizationId}`,
                use: 'official',
                value: `MED-${prescriptionId}-1`,
              },
            ],
            status: 'active',
            code: {
              coding: [
                {
                  system: 'http://sys-ids.kemkes.go.id/kfa',
                  code: '93001019',
                  display: prescriptionText.slice(0, 100),
                },
              ],
              text: prescriptionText,
            },
            extension: [
              {
                url: 'https://fhir.kemkes.go.id/r4/StructureDefinition/MedicationType',
                valueCodeableConcept: {
                  coding: [
                    {
                      system:
                        'http://terminology.kemkes.go.id/CodeSystem/medication-type',
                      code: 'NC',
                      display: 'Non-compound',
                    },
                  ],
                },
              },
            ],
          }
          const medRes = await createSatusehatMedication(organization, medPayload)
          if (medRes.body.id && typeof medRes.body.id === 'string') {
            medicationId = medRes.body.id
          }
        } catch (medErr) {
          logger.warn('medication.satusehat_sync_warning', {
            error: medErr instanceof Error ? medErr.message : String(medErr),
          })
        }

        const medReqPayload = {
          resourceType: 'MedicationRequest',
          identifier: [
            {
              system: `http://sys-ids.kemkes.go.id/prescription/${credentials.organizationId}`,
              use: 'official',
              value: prescriptionId,
            },
            {
              system: `http://sys-ids.kemkes.go.id/prescription-item/${credentials.organizationId}`,
              use: 'official',
              value: `${prescriptionId}-1`,
            },
          ],
          status: 'completed',
          intent: 'order',
          category: [
            {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/medicationrequest-category',
                  code:
                    encounter.encounterType === 'inpatient' ||
                    payload.actionType === 'rawat_inap'
                      ? 'inpatient'
                      : 'outpatient',
                  display:
                    encounter.encounterType === 'inpatient' ||
                    payload.actionType === 'rawat_inap'
                      ? 'Inpatient'
                      : 'Outpatient',
                },
              ],
            },
          ],
          priority: 'routine',
          medicationReference: {
            reference: medicationId
              ? `Medication/${medicationId}`
              : `Medication/8f299a19-5887-4b8e-90a2-c2c15ecbe1d1`,
            display: prescriptionText,
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          authoredOn: nowIso,
          requester: {
            reference: practitionerRef,
            display: encounter.practitionerName ?? 'Dokter Pemeriksa',
          },
          ...(satusehatConditionId
            ? {
                reasonReference: [
                  {
                    reference: `Condition/${satusehatConditionId}`,
                    display: payload.assessment.diagnosis || 'Diagnosis',
                  },
                ],
              }
            : {}),
          dosageInstruction: [
            {
              sequence: 1,
              text: prescriptionText,
              patientInstruction: prescriptionText,
            },
          ],
          dispenseRequest: {
            dispenseInterval: {
              value: 1,
              unit: 'days',
              system: 'http://unitsofmeasure.org',
              code: 'd',
            },
            validityPeriod: {
              start: nowIso,
              end: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            },
            numberOfRepeatsAllowed: 0,
            performer: {
              reference: `Organization/${credentials.organizationId}`,
            },
          },
        }
        const medRes = await createSatusehatMedicationRequest(organization, medReqPayload)
        if (medRes.body.id && typeof medRes.body.id === 'string') {
          satusehatMedicationRequestId = medRes.body.id
        }
      }

      // 1f. ServiceRequest (Rujukan / Penunjang)
      if (
        payload.actionType === 'rujukan_internal' ||
        payload.actionType === 'rujukan_eksternal' ||
        payload.actionType === 'penunjang'
      ) {
        const srvPayload = {
          resourceType: 'ServiceRequest',
          status: 'active',
          intent: 'order',
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          authoredOn: nowIso,
          requester: {
            reference: practitionerRef,
            display: encounter.practitionerName ?? 'Dokter Pemeriksa',
          },
          code: {
            text:
              payload.actionType === 'penunjang'
                ? `Pemeriksaan Penunjang: ${String(payload.actionDetails?.testName || 'Lab/Radiologi')}`
                : payload.actionType === 'rujukan_internal'
                  ? `Rujukan Internal ke Poli ${String(payload.actionDetails?.targetPoli || '')}`
                  : `Rujukan Eksternal ke ${String(payload.actionDetails?.targetHospital || '')} - ${String(payload.actionDetails?.targetPoli || '')}`,
          },
        }
        const srvRes = await createSatusehatServiceRequest(organization, srvPayload)
        if (srvRes.body.id && typeof srvRes.body.id === 'string') {
          satusehatServiceRequestId = srvRes.body.id
        }
      }
    } catch (syncError) {
      logger.warn('doctor_assessment.satusehat_sync_warning', {
        encounterId: encounter.id,
        error: syncError instanceof Error ? syncError.message : String(syncError),
      })
    }
  }

  // 2. If Action is Rawat Inap, create an Inpatient Encounter in SATUSEHAT & DB
  if (payload.actionType === 'rawat_inap') {
    const wardName = String(payload.actionDetails?.ward || 'VIP 1')
    const roomName = String(payload.actionDetails?.room || wardName)
    const nowIso = new Date().toISOString()
    let satusehatRanapId: string | null = null

    if (patient.satusehatId) {
      try {
        const ranapPayload = {
          resourceType: 'Encounter',
          status: 'in-progress',
          class: {
            system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
            code: 'IMP',
            display: 'inpatient encounter',
          },
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          period: {
            start: nowIso,
          },
          statusHistory: [
            {
              status: 'in-progress',
              period: {
                start: nowIso,
              },
            },
          ],
          location: [
            {
              location: {
                reference: `Location/${encounter.locationId}`,
                display: `Ruang Rawat Inap - ${wardName}`,
              },
            },
          ],
          participant: [
            {
              type: [
                {
                  coding: [
                    {
                      system:
                        'http://terminology.hl7.org/CodeSystem/v3-ParticipationType',
                      code: 'ATND',
                      display: 'attender',
                    },
                  ],
                },
              ],
              individual: {
                reference: `Practitioner/${encounter.practitionerId ?? 'N10000001'}`,
                display: encounter.practitionerName ?? 'Dokter Pemeriksa',
              },
            },
          ],
          serviceProvider: {
            reference: `Organization/${credentials.organizationId}`,
          },
          identifier: [
            {
              system: `http://sys-ids.kemkes.go.id/encounter/${credentials.organizationId}`,
              value: `RANAP-${wardName.replace(/\s+/g, '-')}-${Date.now()}`,
            },
          ],
          reasonCode: [
            {
              text:
                payload.assessment.diagnosis ||
                encounter.complaint ||
                'Rawat Inap',
            },
          ],
        }
        const ranapRes = await createSatusehatEncounter(organization, ranapPayload)
        if (ranapRes.body.id && typeof ranapRes.body.id === 'string') {
          satusehatRanapId = ranapRes.body.id
        }
      } catch (ranapError) {
        logger.warn('inpatient.satusehat_ranap_sync_warning', {
          error: ranapError instanceof Error ? ranapError.message : String(ranapError),
        })
      }
    }

    const ranapPrescription = payload.actionDetails?.prescription
      ? String(payload.actionDetails.prescription)
      : null
    let ranapPharmacyQueue: string | null = null
    if (ranapPrescription) {
      ranapPharmacyQueue = await generatePharmacyQueueNumber(organization, true)
    }

    const [savedRanap] = await db
      .insert(encounters)
      .values({
        satusehatOrganization: organization,
        satusehatId: satusehatRanapId,
        patientId: patient.id,
        patientSatusehatId: patient.satusehatId,
        patientName: patient.nameText,
        patientNik: patient.nik,
        queueNumber: 'RANAP',
        locationId: encounter.locationId,
        locationName: `Rawat Inap - ${wardName}`,
        locationIdentifier: 'RAWAT-INAP',
        encounterType: 'inpatient',
        ward: wardName,
        room: roomName,
        status: 'in-progress',
        complaint: payload.assessment.diagnosis || encounter.complaint,
        practitionerId: encounter.practitionerId,
        practitionerName: encounter.practitionerName,
        satusehatConditionId,
        periodStart: new Date(),
        actionType: 'rawat_inap',
        actionDetails: payload.actionDetails ?? null,
        prescription: ranapPrescription,
        pharmacyQueueNumber: ranapPharmacyQueue,
        pharmacyStatus: ranapPrescription ? 'pending' : null,
      })
      .returning()

    createdInpatientEncounter = savedRanap
  }

  // 2b. If Action is Rujukan Internal, create Encounter in Target Poli in the same RS
  let internalAcceptedEncounterId: string | null = null
  if (payload.actionType === 'rujukan_internal') {
    const targetPoli = String(payload.actionDetails?.targetPoli || 'POLI-PENYAKIT-DALAM')
    const targetPoliConfig = getPoliklinikByIdentifier(targetPoli)
    const targetPoliName = targetPoliConfig?.name || targetPoli
    const reason = String(payload.actionDetails?.referralReason || 'Pindah poli konsultasi')
    const nextQueue = await generateQueueNumber(organization, targetPoli)

    const [internalEncounter] = await db
      .insert(encounters)
      .values({
        satusehatOrganization: organization,
        patientId: patient.id,
        patientSatusehatId: patient.satusehatId,
        patientName: patient.nameText,
        patientNik: patient.nik,
        queueNumber: nextQueue,
        locationId: targetPoliConfig?.id || encounter.locationId,
        locationName: targetPoliName,
        locationIdentifier: targetPoli,
        status: 'arrived',
        complaint: `Pindah dari ${encounter.locationName}: ${reason}`,
        periodStart: new Date(),
        actionType: 'none',
        satusehatConditionId,
        satusehatServiceRequestId,
      })
      .returning()

    internalAcceptedEncounterId = internalEncounter.id
  }

  const prescriptionText =
    payload.actionType === 'resep_obat' && payload.actionDetails?.prescription
      ? String(payload.actionDetails.prescription)
      : null

  let pharmacyQueueNumber: string | null = encounter.pharmacyQueueNumber || null
  if (prescriptionText && !pharmacyQueueNumber) {
    const isRanap =
      encounter.encounterType === 'inpatient' ||
      payload.actionType === 'rawat_inap'
    pharmacyQueueNumber = await generatePharmacyQueueNumber(
      organization,
      isRanap,
    )
  }

  // Referral details extraction
  const isInternal = payload.actionType === 'rujukan_internal'
  const isExternal = payload.actionType === 'rujukan_eksternal'
  const targetHospital = isExternal
    ? String(payload.actionDetails?.targetHospital || 'B').includes('B')
      ? 'B'
      : String(payload.actionDetails?.targetHospital || 'B')
    : null
  const targetPoli =
    isInternal || isExternal
      ? String(payload.actionDetails?.targetPoli || 'POLI-PENYAKIT-DALAM')
      : null
  const targetPoliName = targetPoli
    ? getPoliklinikByIdentifier(targetPoli)?.name || targetPoli
    : null
  const referralSchedule = isExternal
    ? String(payload.actionDetails?.schedule || new Date().toISOString().slice(0, 10))
    : null
  const referralReason =
    isInternal || isExternal
      ? String(payload.actionDetails?.referralReason || '')
      : null

  // 3. Update the Current Outpatient Encounter to Finished + Save Assessment
  const [updatedEncounter] = await db
    .update(encounters)
    .set({
      status: 'finished',
      periodEnd: new Date(),
      assessment: payload.assessment,
      actionType: payload.actionType,
      actionDetails: payload.actionDetails ?? null,
      prescription: prescriptionText,
      pharmacyQueueNumber: prescriptionText ? pharmacyQueueNumber : null,
      pharmacyStatus: prescriptionText ? 'pending' : null,
      pharmacyIssueMessage: null,
      // Referral columns
      referralType: isInternal ? 'internal' : isExternal ? 'eksternal' : null,
      referralStatus: isInternal ? 'accepted' : isExternal ? 'pending' : null,
      referralTargetHospital: targetHospital,
      referralTargetLocation: targetPoli,
      referralTargetLocationName: targetPoliName,
      referralSchedule,
      referralReason,
      referralRejectionReason: null,
      referralAcceptedEncounterId: internalAcceptedEncounterId,
      satusehatObservationIds: obsIds.length > 0 ? obsIds : null,
      satusehatConditionId,
      satusehatMedicationRequestId,
      satusehatServiceRequestId,
      satusehatLastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, payload.encounterId))
    .returning()

  // 4. Also update patient's health history summary in DB
  const historyEntry = `[${new Date().toLocaleDateString('id-ID')}] ${encounter.locationName}: ${payload.assessment.diagnosis || encounter.complaint || 'Pemeriksaan'}`
  const existingHistory = patient.healthHistory ? `${patient.healthHistory}\n${historyEntry}` : historyEntry

  await db
    .update(patients)
    .set({
      healthHistory: existingHistory,
      updatedAt: new Date(),
    })
    .where(eq(patients.id, patient.id))

  logger.success('doctor_assessment.completed', {
    encounterId: updatedEncounter.id,
    actionType: payload.actionType,
    inpatientCreated: Boolean(createdInpatientEncounter),
    internalReferralCreated: Boolean(internalAcceptedEncounterId),
  })

  return {
    encounter: updatedEncounter,
    inpatientEncounter: createdInpatientEncounter,
  }
}

export async function acceptIncomingReferral(
  organization: SatusehatOrganization,
  encounterId: string,
  confirmedSchedule?: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(eq(encounters.id, encounterId))

  if (!encounter) {
    throw new Error('Permintaan rujukan tidak ditemukan')
  }

  if (encounter.referralType !== 'eksternal') {
    throw new Error('Bukan merupakan rujukan eksternal')
  }

  // 1. Find patient in database
  const [existingPatient] = await db
    .select()
    .from(patients)
    .where(
      or(
        eq(patients.id, encounter.patientId),
        encounter.patientNik ? eq(patients.nik, encounter.patientNik) : sql`false`,
        encounter.patientSatusehatId
          ? eq(patients.satusehatId, encounter.patientSatusehatId)
          : sql`false`,
      ),
    )

  const patientIdForNewEncounter = existingPatient?.id || encounter.patientId
  const patientSatusehatId = existingPatient?.satusehatId || encounter.patientSatusehatId
  const patientNameText = existingPatient?.nameText || encounter.patientName
  const targetPoli = encounter.referralTargetLocation || 'POLI-PENYAKIT-DALAM'
  const targetPoliConfig = getPoliklinikByIdentifier(targetPoli)
  const targetPoliName = targetPoliConfig?.name || encounter.referralTargetLocationName || 'Poliklinik Penyakit Dalam'
  const nextQueue = await generateQueueNumber(organization, targetPoli)
  const targetCredentials = getSatusehatCredentials(organization)
  let satusehatEncounterIdInTarget: string | null = null

  // 2. Register SATUSEHAT Encounter in RS B
  if (patientSatusehatId) {
    try {
      const nowIso = new Date().toISOString()
      const targetEncounterPayload = {
        resourceType: 'Encounter',
        status: 'arrived',
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: 'AMB',
          display: 'ambulatory',
        },
        subject: {
          reference: `Patient/${patientSatusehatId}`,
          display: patientNameText,
        },
        period: {
          start: confirmedSchedule ? new Date(confirmedSchedule).toISOString() : nowIso,
        },
        statusHistory: [
          {
            status: 'arrived',
            period: {
              start: nowIso,
            },
          },
        ],
        location: [
          {
            location: {
              reference: `Location/${targetPoliConfig?.id || targetPoli}`,
              display: targetPoliName,
            },
          },
        ],
        serviceProvider: {
          reference: `Organization/${targetCredentials.organizationId}`,
        },
        identifier: [
          {
            system: `http://sys-ids.kemkes.go.id/encounter/${targetCredentials.organizationId}`,
            value: `${targetPoli}-${nextQueue}`,
          },
        ],
        ...(encounter.satusehatServiceRequestId
          ? {
              basedOn: [
                {
                  reference: `ServiceRequest/${encounter.satusehatServiceRequestId}`,
                },
              ],
            }
          : {}),
        reasonCode: [
          {
            text: `Rujukan dari RS A: ${encounter.referralReason || 'Pemeriksaan lanjut'}`,
          },
        ],
      }

      const ssRes = await createSatusehatEncounter(organization, targetEncounterPayload)
      if (ssRes.body.id && typeof ssRes.body.id === 'string') {
        satusehatEncounterIdInTarget = ssRes.body.id
      }
    } catch (ssErr) {
      logger.warn('referral_accept.satusehat_sync_warning', {
        encounterId,
        error: ssErr instanceof Error ? ssErr.message : String(ssErr),
      })
    }
  }

  // 3. Create active queue Encounter in RS B
  const [newTargetEncounter] = await db
    .insert(encounters)
    .values({
      satusehatOrganization: organization,
      satusehatId: satusehatEncounterIdInTarget,
      patientId: patientIdForNewEncounter,
      patientSatusehatId: encounter.patientSatusehatId,
      patientName: encounter.patientName,
      patientNik: encounter.patientNik,
      queueNumber: nextQueue,
      locationId: targetPoliConfig?.id || targetPoli,
      locationName: targetPoliName,
      locationIdentifier: targetPoli,
      status: 'arrived',
      complaint: `Rujukan dari RS A (${encounter.locationName}): ${encounter.referralReason || ''}`,
      periodStart: confirmedSchedule ? new Date(confirmedSchedule) : new Date(),
      actionType: 'none',
      satusehatServiceRequestId: encounter.satusehatServiceRequestId,
    })
    .returning()

  // 4. Mark referral as accepted on source encounter
  const [updatedOriginal] = await db
    .update(encounters)
    .set({
      referralStatus: 'accepted',
      referralProcessedAt: new Date(),
      referralProcessedBy: `Administrasi ${organization === 'B' ? 'RS B' : organization}`,
      referralAcceptedEncounterId: newTargetEncounter.id,
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.success('referral.accepted', {
    sourceEncounterId: encounterId,
    newEncounterId: newTargetEncounter.id,
    targetPoli,
    queueNumber: nextQueue,
  })

  return {
    originalEncounter: updatedOriginal,
    newEncounter: newTargetEncounter,
  }
}

export async function rejectIncomingReferral(
  organization: SatusehatOrganization,
  encounterId: string,
  rejectionReason: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(eq(encounters.id, encounterId))

  if (!encounter) {
    throw new Error('Permintaan rujukan tidak ditemukan')
  }

  const [updated] = await db
    .update(encounters)
    .set({
      referralStatus: 'rejected',
      referralRejectionReason: rejectionReason,
      referralProcessedAt: new Date(),
      referralProcessedBy: `Administrasi ${organization === 'B' ? 'RS B' : organization}`,
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.warn('referral.rejected', {
    encounterId,
    patientName: encounter.patientName,
    rejectionReason,
  })

  return updated
}

export async function reviseDoctorReferral(
  organization: SatusehatOrganization,
  encounterId: string,
  revision: {
    targetHospital?: string
    targetPoli?: string
    schedule?: string
    referralReason?: string
    actionType?: string
  },
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter tidak ditemukan di organisasi ini')
  }

  const targetPoli = revision.targetPoli || encounter.referralTargetLocation || 'POLI-PENYAKIT-DALAM'
  const targetPoliConfig = getPoliklinikByIdentifier(targetPoli)
  const targetPoliName = targetPoliConfig?.name || targetPoli
  const targetHospital = (revision.targetHospital || 'B').includes('B') ? 'B' : revision.targetHospital || 'B'

  const [updated] = await db
    .update(encounters)
    .set({
      actionType: revision.actionType || 'rujukan_eksternal',
      referralType: 'eksternal',
      referralStatus: 'pending',
      referralTargetHospital: targetHospital,
      referralTargetLocation: targetPoli,
      referralTargetLocationName: targetPoliName,
      referralSchedule: revision.schedule || encounter.referralSchedule,
      referralReason: revision.referralReason || encounter.referralReason,
      referralRejectionReason: null,
      referralProcessedAt: null,
      referralProcessedBy: null,
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.success('referral.revised', {
    encounterId,
    patientName: encounter.patientName,
    targetHospital,
    targetPoli,
  })

  return updated
}

export async function dischargeInpatient(
  organization: SatusehatOrganization,
  encounterId: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
        eq(encounters.encounterType, 'inpatient'),
      ),
    )

  if (!encounter) {
    throw new Error('Inpatient encounter not found')
  }

  const now = new Date()

  // Sync discharge to SATUSEHAT if remote id exists
  if (encounter.satusehatId) {
    try {
      const credentials = getSatusehatCredentials(organization)
      let conditionRef = encounter.satusehatConditionId

      // If condition doesn't exist yet, create a quick discharge condition
      if (!conditionRef && encounter.patientSatusehatId) {
        try {
          const condRes = await createSatusehatCondition(organization, {
            resourceType: 'Condition',
            clinicalStatus: {
              coding: [
                {
                  system:
                    'http://terminology.hl7.org/CodeSystem/condition-clinical',
                  code: 'active',
                  display: 'Active',
                },
              ],
            },
            category: [
              {
                coding: [
                  {
                    system:
                      'http://terminology.hl7.org/CodeSystem/condition-category',
                    code: 'encounter-diagnosis',
                    display: 'Encounter Diagnosis',
                  },
                ],
              },
            ],
            code: {
              text: encounter.complaint || 'Rawat Inap',
            },
            subject: {
              reference: `Patient/${encounter.patientSatusehatId}`,
              display: encounter.patientName,
            },
            encounter: {
              reference: `Encounter/${encounter.satusehatId}`,
            },
          })
          if (condRes.body.id && typeof condRes.body.id === 'string') {
            conditionRef = condRes.body.id
          }
        } catch {
          // ignore
        }
      }

      const updatePayload = {
        resourceType: 'Encounter',
        id: encounter.satusehatId,
        status: 'finished',
        class: {
          system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
          code: 'IMP',
          display: 'inpatient encounter',
        },
        subject: {
          reference: `Patient/${encounter.patientSatusehatId}`,
          display: encounter.patientName,
        },
        period: {
          start: encounter.periodStart.toISOString(),
          end: now.toISOString(),
        },
        statusHistory: [
          {
            status: 'in-progress',
            period: {
              start: encounter.periodStart.toISOString(),
              end: now.toISOString(),
            },
          },
          {
            status: 'finished',
            period: {
              start: now.toISOString(),
              end: now.toISOString(),
            },
          },
        ],
        location: [
          {
            location: {
              reference: `Location/${encounter.locationId}`,
              display: `Ruang Rawat Inap - ${encounter.ward || 'VIP'}`,
            },
          },
        ],
        participant: [
          {
            type: [
              {
                coding: [
                  {
                    system:
                      'http://terminology.hl7.org/CodeSystem/v3-ParticipationType',
                    code: 'ATND',
                    display: 'attender',
                  },
                ],
              },
            ],
            individual: {
              reference: `Practitioner/${encounter.practitionerId ?? 'N10000001'}`,
              display: encounter.practitionerName ?? 'Dokter Pemeriksa',
            },
          },
        ],
        serviceProvider: {
          reference: `Organization/${credentials.organizationId}`,
        },
        identifier: [
          {
            system: `http://sys-ids.kemkes.go.id/encounter/${credentials.organizationId}`,
            value: `RANAP-${(encounter.ward || 'VIP').replace(/\s+/g, '-')}-${encounter.createdAt.getTime()}`,
          },
        ],
        reasonCode: [
          {
            text: encounter.complaint || 'Rawat Inap',
          },
        ],
        ...(conditionRef
          ? {
              diagnosis: [
                {
                  condition: {
                    reference: `Condition/${conditionRef}`,
                    display: encounter.complaint || 'Rawat Inap',
                  },
                  use: {
                    coding: [
                      {
                        system:
                          'http://terminology.hl7.org/CodeSystem/diagnosis-role',
                        code: 'AD',
                        display: 'Admission diagnosis',
                      },
                    ],
                  },
                  rank: 1,
                },
              ],
            }
          : {}),
        hospitalization: {
          dischargeDisposition: {
            coding: [
              {
                system:
                  'http://terminology.hl7.org/CodeSystem/discharge-disposition',
                code: 'home',
                display: 'Home',
              },
            ],
            text: 'Pulang ke Rumah / Selesai Rawat Inap',
          },
        },
      }
      await updateSatusehatEncounter(organization, encounter.satusehatId, updatePayload)
    } catch (syncError) {
      logger.warn('inpatient_discharge.satusehat_sync_warning', {
        encounterId,
        error: syncError instanceof Error ? syncError.message : String(syncError),
      })
    }
  }

  const [discharged] = await db
    .update(encounters)
    .set({
      status: 'finished',
      periodEnd: now,
      satusehatLastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.success('inpatient.discharged', {
    encounterId: discharged.id,
    patientName: discharged.patientName,
    ward: discharged.ward,
  })

  return discharged
}

export async function reportPharmacyIssue(
  organization: SatusehatOrganization,
  encounterId: string,
  issueMessage: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter not found in this organization')
  }

  const [updated] = await db
    .update(encounters)
    .set({
      pharmacyStatus: 'issue',
      pharmacyIssueMessage: issueMessage,
      pharmacyIssueAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.warn('pharmacy.issue_reported', {
    encounterId,
    patientName: encounter.patientName,
    message: issueMessage,
  })

  return updated
}

export async function reviseDoctorPrescription(
  organization: SatusehatOrganization,
  encounterId: string,
  revisedPrescription: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter not found in this organization')
  }

  // Push updated MedicationRequest to SATUSEHAT if satusehatMedicationRequestId exists
  if (encounter.satusehatMedicationRequestId) {
    try {
      const [patient] = await db
        .select()
        .from(patients)
        .where(eq(patients.id, encounter.patientId))

      if (patient?.satusehatId && encounter.satusehatId) {
        const practitionerRef = encounter.practitionerId
          ? `Practitioner/${encounter.practitionerId}`
          : 'Practitioner/N10000001'

        const medReqPayload = {
          resourceType: 'MedicationRequest',
          id: encounter.satusehatMedicationRequestId,
          status: 'active',
          intent: 'order',
          subject: {
            reference: `Patient/${patient.satusehatId}`,
            display: patient.nameText,
          },
          encounter: {
            reference: `Encounter/${encounter.satusehatId}`,
          },
          authoredOn: new Date().toISOString(),
          requester: {
            reference: practitionerRef,
            display: encounter.practitionerName ?? 'Dokter Pemeriksa',
          },
          medicationCodeableConcept: {
            text: revisedPrescription,
          },
        }
        await updateSatusehatMedicationRequest(
          organization,
          encounter.satusehatMedicationRequestId,
          medReqPayload,
        )
      }
    } catch (syncError) {
      logger.warn('revise_prescription.satusehat_sync_warning', {
        encounterId,
        error: syncError instanceof Error ? syncError.message : String(syncError),
      })
    }
  }

  const existingDetails = (encounter.actionDetails as Record<string, unknown>) || {}
  let pharmacyQueueNumber = encounter.pharmacyQueueNumber
  if (!pharmacyQueueNumber) {
    const isRanap =
      encounter.encounterType === 'inpatient' ||
      encounter.actionType === 'rawat_inap'
    pharmacyQueueNumber = await generatePharmacyQueueNumber(
      organization,
      isRanap,
    )
  }

  const [updated] = await db
    .update(encounters)
    .set({
      prescription: revisedPrescription,
      pharmacyQueueNumber,
      pharmacyStatus: 'revised',
      pharmacyIssueMessage: null,
      actionDetails: {
        ...existingDetails,
        prescription: revisedPrescription,
      },
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.success('prescription.revised', {
    encounterId,
    patientName: encounter.patientName,
    newPrescription: revisedPrescription,
  })

  return updated
}

export async function preparePharmacyMedication(
  organization: SatusehatOrganization,
  encounterId: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter not found in this organization')
  }

  const now = new Date()
  const [updated] = await db
    .update(encounters)
    .set({
      pharmacyStatus: 'prepared',
      pharmacyPreparedAt: now,
      updatedAt: now,
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.success('pharmacy.prepared', {
    encounterId: updated.id,
    patientName: updated.patientName,
    preparedAt: now.toISOString(),
  })

  return updated
}

export async function completePharmacyDispense(
  organization: SatusehatOrganization,
  encounterId: string,
) {
  const [encounter] = await db
    .select()
    .from(encounters)
    .where(
      and(
        eq(encounters.id, encounterId),
        eq(encounters.satusehatOrganization, organization),
      ),
    )

  if (!encounter) {
    throw new Error('Encounter not found in this organization')
  }

  // Push MedicationDispense to SATUSEHAT
  const [patient] = await db
    .select()
    .from(patients)
    .where(eq(patients.id, encounter.patientId))

  if (patient?.satusehatId && encounter.satusehatId) {
    try {
      const nowIso = new Date().toISOString()
      const preparedIso = encounter.pharmacyPreparedAt
        ? new Date(encounter.pharmacyPreparedAt).toISOString()
        : nowIso
      const credentials = getSatusehatCredentials(organization)
      const prescriptionId = `RX-${encounter.queueNumber || '001'}-${encounter.createdAt.getTime()}`
      const dispensePayload = {
        resourceType: 'MedicationDispense',
        identifier: [
          {
            system: `http://sys-ids.kemkes.go.id/prescription/${credentials.organizationId}`,
            use: 'official',
            value: prescriptionId,
          },
          {
            system: `http://sys-ids.kemkes.go.id/prescription-item/${credentials.organizationId}`,
            use: 'official',
            value: `${prescriptionId}-1`,
          },
        ],
        status: 'completed',
        category: {
          coding: [
            {
              system:
                'http://terminology.hl7.org/fhir/CodeSystem/medicationdispense-category',
              code:
                encounter.encounterType === 'inpatient'
                  ? 'inpatient'
                  : 'outpatient',
              display:
                encounter.encounterType === 'inpatient'
                  ? 'Inpatient'
                  : 'Outpatient',
            },
          ],
        },
        medicationReference: {
          reference: 'Medication/8f299a19-5887-4b8e-90a2-c2c15ecbe1d1',
          display: encounter.prescription || 'Resep Obat',
        },
        ...(encounter.satusehatMedicationRequestId
          ? {
              authorizingPrescription: [
                {
                  reference: `MedicationRequest/${encounter.satusehatMedicationRequestId}`,
                },
              ],
            }
          : {}),
        subject: {
          reference: `Patient/${patient.satusehatId}`,
          display: patient.nameText,
        },
        context: {
          reference: `Encounter/${encounter.satusehatId}`,
        },
        whenPrepared: preparedIso,
        whenHandedOver: nowIso,
        note: [
          {
            text:
              encounter.prescription ||
              'Resep Obat Diserahkan oleh Petugas Farmasi',
          },
        ],
      }
      await createSatusehatMedicationDispense(organization, dispensePayload)
    } catch (syncError) {
      logger.warn('pharmacy_dispense.satusehat_sync_warning', {
        encounterId,
        error: syncError instanceof Error ? syncError.message : String(syncError),
      })
    }
  }

  const [completed] = await db
    .update(encounters)
    .set({
      pharmacyStatus: 'completed',
      pharmacyDispensedAt: new Date(),
      status: 'finished',
      periodEnd: encounter.periodEnd || new Date(),
      satusehatLastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(encounters.id, encounterId))
    .returning()

  logger.success('pharmacy.dispensed', {
    encounterId: completed.id,
    patientName: completed.patientName,
  })

  return completed
}



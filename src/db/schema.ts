import { relations } from 'drizzle-orm'
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const todos = pgTable('todos', {
  id: serial().primaryKey(),
  title: text().notNull(),
  createdAt: timestamp('created_at').defaultNow(),
})

type FhirObject = Record<string, unknown>

export const patientGender = pgEnum('patient_gender', [
  'male',
  'female',
  'other',
  'unknown',
])

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull(),
  role: text('role').default('pending').notNull(),
  satusehatOrganization: text('satusehat_organization')
    .default('unassigned')
    .notNull(),
})

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_userId_idx').on(table.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  (table) => [index('account_userId_idx').on(table.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
)

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}))

export const patients = pgTable(
  'patients',
  {
    id: uuid().defaultRandom().primaryKey(),
    resourceType: text('resource_type').notNull().default('Patient'),
    satusehatOrganization: text('satusehat_organization').notNull(),
    satusehatId: text('satusehat_id').unique(),
    meta: jsonb().$type<FhirObject>(),
    identifier: jsonb().$type<FhirObject[]>().notNull(),
    nik: text().unique(),
    nikIbu: text('nik_ibu'),
    active: boolean().notNull().default(true),
    name: jsonb().$type<FhirObject[]>().notNull(),
    nameText: text('name_text').notNull(),
    telecom: jsonb().$type<FhirObject[]>(),
    gender: patientGender(),
    birthDate: date('birth_date'),
    deceasedBoolean: boolean('deceased_boolean').notNull().default(false),
    address: jsonb().$type<FhirObject[]>(),
    healthHistory: text('health_history'),
    allergyHistory: text('allergy_history'),
    maritalStatus: jsonb('marital_status').$type<FhirObject>(),
    multipleBirthInteger: integer('multiple_birth_integer'),
    contact: jsonb().$type<FhirObject[]>(),
    communication: jsonb().$type<FhirObject[]>(),
    link: jsonb().$type<FhirObject[]>(),
    extension: jsonb().$type<FhirObject[]>(),
    satusehatLastSyncedAt: timestamp('satusehat_last_synced_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('patients_satusehat_organization_idx').on(
      table.satusehatOrganization,
    ),
    index('patients_nik_ibu_idx').on(table.nikIbu),
    index('patients_name_birth_date_idx').on(table.nameText, table.birthDate),
  ],
)

export const encounterStatus = pgEnum('encounter_status', [
  'planned',
  'arrived',
  'triaged',
  'in-progress',
  'onleave',
  'finished',
  'cancelled',
])

export const encounters = pgTable(
  'encounters',
  {
    id: uuid().defaultRandom().primaryKey(),
    resourceType: text('resource_type').notNull().default('Encounter'),
    satusehatOrganization: text('satusehat_organization').notNull(),
    satusehatId: text('satusehat_id').unique(),
    patientId: uuid('patient_id')
      .notNull()
      .references(() => patients.id, { onDelete: 'cascade' }),
    patientSatusehatId: text('patient_satusehat_id'),
    patientName: text('patient_name').notNull(),
    patientNik: text('patient_nik'),
    queueNumber: text('queue_number').notNull(),
    locationId: text('location_id').notNull(),
    locationName: text('location_name').notNull(),
    locationIdentifier: text('location_identifier').notNull(),
    practitionerId: text('practitioner_id'),
    practitionerName: text('practitioner_name'),
    status: encounterStatus('status').notNull().default('arrived'),
    complaint: text('complaint'),
    periodStart: timestamp('period_start', { withTimezone: true })
      .notNull()
      .defaultNow(),
    periodEnd: timestamp('period_end', { withTimezone: true }),
    encounterType: text('encounter_type').notNull().default('ambulatory'),
    ward: text('ward'),
    room: text('room'),
    assessment: jsonb('assessment').$type<{
      sistole?: number
      diastole?: number
      heartRate?: number
      temperature?: number
      respiratoryRate?: number
      diagnosis?: string
      diagnosisCode?: string
      notes?: string
    }>(),
    actionType: text('action_type'),
    actionDetails: jsonb('action_details').$type<Record<string, unknown>>(),
    satusehatObservationIds: jsonb('satusehat_observation_ids').$type<
      string[]
    >(),
    satusehatConditionId: text('satusehat_condition_id'),
    satusehatMedicationRequestId: text('satusehat_medication_request_id'),
    satusehatServiceRequestId: text('satusehat_service_request_id'),
    // Pharmacy (Farmasi) Workflow Columns
    prescription: text('prescription'),
    pharmacyQueueNumber: text('pharmacy_queue_number'),
    pharmacyStatus: text('pharmacy_status'), // 'pending' | 'issue' | 'revised' | 'prepared' | 'completed'
    pharmacyIssueMessage: text('pharmacy_issue_message'),
    pharmacyIssueAt: timestamp('pharmacy_issue_at', { withTimezone: true }),
    pharmacyPreparedAt: timestamp('pharmacy_prepared_at', {
      withTimezone: true,
    }),
    pharmacyDispensedAt: timestamp('pharmacy_dispensed_at', {
      withTimezone: true,
    }),
    // Referral (Rujukan Internal & Eksternal) Columns
    referralType: text('referral_type'), // 'internal' | 'eksternal'
    referralStatus: text('referral_status'), // 'pending' | 'accepted' | 'rejected'
    referralTargetHospital: text('referral_target_hospital'),
    referralTargetLocation: text('referral_target_location'),
    referralTargetLocationName: text('referral_target_location_name'),
    referralSchedule: text('referral_schedule'),
    referralReason: text('referral_reason'),
    referralRejectionReason: text('referral_rejection_reason'),
    referralProcessedAt: timestamp('referral_processed_at', {
      withTimezone: true,
    }),
    referralProcessedBy: text('referral_processed_by'),
    referralAcceptedEncounterId: uuid('referral_accepted_encounter_id'),
    // Schedule Bound Encounter Columns
    scheduleId: uuid('schedule_id').references(
      () => practitionerSchedules.id,
      { onDelete: 'set null' },
    ),
    bookingDate: text('booking_date'),
    sessionCode: text('session_code'),
    sessionLabel: text('session_label'),
    rescheduledFromId: uuid('rescheduled_from_id'),
    cancellationReason: text('cancellation_reason'),
    meta: jsonb().$type<FhirObject>(),
    identifier: jsonb().$type<FhirObject[]>(),
    satusehatLastSyncedAt: timestamp('satusehat_last_synced_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('encounters_org_location_idx').on(
      table.satusehatOrganization,
      table.locationIdentifier,
    ),
    index('encounters_status_idx').on(table.status),
    index('encounters_patient_id_idx').on(table.patientId),
    index('encounters_created_at_idx').on(table.createdAt),
    index('encounters_type_ward_idx').on(table.encounterType, table.ward),
    index('encounters_referral_idx').on(
      table.referralTargetHospital,
      table.referralStatus,
    ),
    index('encounters_schedule_booking_idx').on(
      table.scheduleId,
      table.bookingDate,
    ),
    index('encounters_booking_date_idx').on(
      table.satusehatOrganization,
      table.bookingDate,
    ),
    uniqueIndex('encounters_org_poli_date_session_queue_idx').on(
      table.satusehatOrganization,
      table.locationIdentifier,
      table.bookingDate,
      table.sessionCode,
      table.queueNumber,
    ),
  ],
)

export const patientRelations = relations(patients, ({ many }) => ({
  encounters: many(encounters),
}))

export const encounterRelations = relations(encounters, ({ one }) => ({
  patient: one(patients, {
    fields: [encounters.patientId],
    references: [patients.id],
  }),
  schedule: one(practitionerSchedules, {
    fields: [encounters.scheduleId],
    references: [practitionerSchedules.id],
  }),
}))

export const facilities = pgTable(
  'facilities',
  {
    id: uuid().defaultRandom().primaryKey(),
    satusehatOrganization: text('satusehat_organization')
      .notNull()
      .default('A'),
    satusehatLocationId: text('satusehat_location_id'),
    identifier: text('identifier').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    physicalType: text('physical_type').notNull().default('ro'),
    status: text('status').notNull().default('active'),
    doctorIds: jsonb('doctor_ids').$type<string[]>(),
    doctorNames: jsonb('doctor_names').$type<string[]>(),
    satusehatLastSyncedAt: timestamp('satusehat_last_synced_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('facilities_org_idx').on(table.satusehatOrganization),
    index('facilities_identifier_idx').on(table.identifier),
  ],
)

export const hospitalProfiles = pgTable(
  'hospital_profiles',
  {
    id: uuid().defaultRandom().primaryKey(),
    satusehatOrganization: text('satusehat_organization').notNull().unique(),
    satusehatOrgId: text('satusehat_org_id').notNull(),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email'),
    address: text('address'),
    city: text('city'),
    postalCode: text('postal_code'),
    active: boolean('active').notNull().default(true),
    satusehatLastSyncedAt: timestamp('satusehat_last_synced_at', {
      withTimezone: true,
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('hospital_profiles_org_idx').on(table.satusehatOrganization),
  ],
)

export const chatConversations = pgTable(
  'chat_conversations',
  {
    id: uuid().defaultRandom().primaryKey(),
    satusehatOrganization: text('satusehat_organization')
      .notNull()
      .default('A'),
    patientId: uuid('patient_id'),
    patientNik: text('patient_nik'),
    patientName: text('patient_name'),
    state: jsonb('state').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('chat_conversations_org_idx').on(table.satusehatOrganization),
    index('chat_conversations_created_at_idx').on(table.createdAt),
  ],
)

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid().defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => chatConversations.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // 'user' | 'assistant' | 'system'
    content: text('content').notNull(),
    widgetType: text('widget_type'),
    widgetData: jsonb('widget_data').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('chat_messages_conv_idx').on(table.conversationId),
    index('chat_messages_created_at_idx').on(table.createdAt),
  ],
)
export const practitionerSchedules = pgTable(
  'practitioner_schedules',
  {
    id: uuid().defaultRandom().primaryKey(),
    satusehatOrganization: text('satusehat_organization')
      .$type<'A' | 'B'>()
      .notNull()
      .default('A'),
    doctorId: text('doctor_id').notNull(),
    doctorName: text('doctor_name').notNull(),
    facilityId: uuid('facility_id')
      .notNull()
      .references(() => facilities.id, { onDelete: 'cascade' }),
    facilityName: text('facility_name').notNull(),
    facilityIdentifier: text('facility_identifier').notNull(),
    dayOfWeek: integer('day_of_week').notNull(),
    sessionLabel: text('session_label').notNull(),
    sessionCode: text('session_code').notNull(),
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    quota: integer('quota').notNull().default(20),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('practitioner_schedules_org_idx').on(table.satusehatOrganization),
    index('practitioner_schedules_doctor_idx').on(table.doctorId),
    index('practitioner_schedules_facility_idx').on(table.facilityId),
    index('practitioner_schedules_day_idx').on(table.dayOfWeek),
  ],
)

export const practitionerScheduleRelations = relations(
  practitionerSchedules,
  ({ one, many }) => ({
    facility: one(facilities, {
      fields: [practitionerSchedules.facilityId],
      references: [facilities.id],
    }),
    overrides: many(scheduleOverrides),
    encounters: many(encounters),
  }),
)

export const scheduleOverrides = pgTable(
  'schedule_overrides',
  {
    id: uuid().defaultRandom().primaryKey(),
    satusehatOrganization: text('satusehat_organization')
      .$type<'A' | 'B'>()
      .notNull()
      .default('A'),
    scheduleId: uuid('schedule_id')
      .notNull()
      .references(() => practitionerSchedules.id, { onDelete: 'cascade' }),
    overrideDate: text('override_date').notNull(),
    isClosed: boolean('is_closed').notNull().default(false),
    startTime: text('start_time'),
    endTime: text('end_time'),
    replacementDoctorId: text('replacement_doctor_id'),
    replacementDoctorName: text('replacement_doctor_name'),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('schedule_overrides_org_idx').on(table.satusehatOrganization),
    index('schedule_overrides_schedule_idx').on(table.scheduleId),
    index('schedule_overrides_date_idx').on(table.overrideDate),
    uniqueIndex('schedule_overrides_schedule_date_idx').on(
      table.scheduleId,
      table.overrideDate,
    ),
  ],
)

export const scheduleOverrideRelations = relations(
  scheduleOverrides,
  ({ one }) => ({
    schedule: one(practitionerSchedules, {
      fields: [scheduleOverrides.scheduleId],
      references: [practitionerSchedules.id],
    }),
  }),
)

export const encounterQueueSequences = pgTable(
  'encounter_queue_sequences',
  {
    id: uuid().defaultRandom().primaryKey(),
    satusehatOrganization: text('satusehat_organization')
      .$type<'A' | 'B'>()
      .notNull(),
    locationIdentifier: text('location_identifier').notNull(),
    bookingDate: text('booking_date').notNull(),
    sessionCode: text('session_code').notNull(),
    lastSequence: integer('last_sequence').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('encounter_queue_sequences_slot_idx').on(
      table.satusehatOrganization,
      table.locationIdentifier,
      table.bookingDate,
      table.sessionCode,
    ),
  ],
)

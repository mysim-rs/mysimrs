import { and, asc, eq, ilike } from 'drizzle-orm'
import { z } from 'zod'

import { db } from '#/db'
import { patients } from '#/db/schema'
import { logger } from '#/lib/logger'
import {
  createSatusehatPatient,
  getSatusehatPatientByDemographics,
  getSatusehatPatientByNik,
  getSatusehatPatientByNikIbu,
  updateSatusehatPatient,
} from './satusehat.service'

const fhirObjectSchema = z.record(z.string(), z.unknown())

export const patientPayloadSchema = z.object({
  resourceType: z.literal('Patient'),
  id: z.string().optional(),
  meta: fhirObjectSchema.optional(),
  identifier: z.array(fhirObjectSchema).min(1),
  active: z.boolean().optional(),
  name: z.array(fhirObjectSchema).min(1),
  telecom: z.array(fhirObjectSchema).optional(),
  gender: z.enum(['male', 'female', 'other', 'unknown']).optional(),
  birthDate: z.string().date().optional(),
  deceasedBoolean: z.boolean().optional(),
  address: z.array(fhirObjectSchema).optional(),
  healthHistory: z.string().optional(),
  allergyHistory: z.string().optional(),
  maritalStatus: fhirObjectSchema.optional(),
  multipleBirthInteger: z.number().int().optional(),
  contact: z.array(fhirObjectSchema).optional(),
  communication: z.array(fhirObjectSchema).optional(),
  link: z.array(fhirObjectSchema).optional(),
  extension: z.array(fhirObjectSchema).optional(),
})

export type PatientPayload = z.infer<typeof patientPayloadSchema>

type Organization = 'A' | 'B'

export class PatientNotFoundError extends Error {
  status = 404
}

export class PatientConflictError extends Error {
  status = 409
}

export class PatientSyncError extends Error {
  status = 502

  constructor(
    message: string,
    readonly patientId: string,
  ) {
    super(message)
  }
}

function identifierValue(
  identifiers: PatientPayload['identifier'],
  system: string,
): string | undefined {
  const value = identifiers.find(
    (identifier) => identifier.system === system,
  )?.value
  return typeof value === 'string' ? value : undefined
}

function getNameText(names: PatientPayload['name']) {
  const name = names.find((value) => value.use === 'official') ?? names[0]
  const text = name.text

  if (typeof text !== 'string' || !text.trim()) {
    throw new PatientConflictError('Patient name text is required')
  }

  return text
}

function toDatabaseValues(
  organization: Organization,
  payload: PatientPayload,
  syncedAt: Date | null = null,
) {
  return {
    resourceType: payload.resourceType,
    satusehatOrganization: organization,
    satusehatId: payload.id ?? null,
    meta: payload.meta ?? null,
    identifier: payload.identifier,
    nik:
      identifierValue(payload.identifier, 'https://fhir.kemkes.go.id/id/nik') ??
      null,
    nikIbu:
      identifierValue(
        payload.identifier,
        'https://fhir.kemkes.go.id/id/nik-ibu',
      ) ?? null,
    active: payload.active ?? true,
    name: payload.name,
    nameText: getNameText(payload.name),
    telecom: payload.telecom ?? null,
    gender: payload.gender ?? null,
    birthDate: payload.birthDate ?? null,
    deceasedBoolean: payload.deceasedBoolean ?? false,
    address: payload.address ?? null,
    healthHistory: payload.healthHistory ?? null,
    allergyHistory: payload.allergyHistory ?? null,
    maritalStatus: payload.maritalStatus ?? null,
    multipleBirthInteger: payload.multipleBirthInteger ?? null,
    contact: payload.contact ?? null,
    communication: payload.communication ?? null,
    link: payload.link ?? null,
    extension: payload.extension ?? null,
    satusehatLastSyncedAt: syncedAt,
    updatedAt: new Date(),
  }
}

function withoutLocalFields(payload: PatientPayload): PatientPayload {
  const {
    id: _id,
    healthHistory: _healthHistory,
    allergyHistory: _allergyHistory,
    ...body
  } = payload
  return body
}

function parseRemotePatient(body: Record<string, unknown>) {
  return patientPayloadSchema.parse(body)
}

export async function listPatients(
  organization: Organization,
  filters: { name?: string; nik?: string; satusehatId?: string },
) {
  const conditions = [eq(patients.satusehatOrganization, organization)]

  if (filters.name)
    conditions.push(ilike(patients.nameText, `%${filters.name}%`))
  if (filters.nik) conditions.push(eq(patients.nik, filters.nik))
  if (filters.satusehatId) {
    conditions.push(eq(patients.satusehatId, filters.satusehatId))
  }

  return db
    .select()
    .from(patients)
    .where(and(...conditions))
    .orderBy(asc(patients.nameText))
}

export async function getPatient(
  organization: Organization,
  patientId: string,
) {
  const result = await db
    .select()
    .from(patients)
    .where(
      and(
        eq(patients.id, patientId),
        eq(patients.satusehatOrganization, organization),
      ),
    )

  if (result.length === 0) {
    throw new PatientNotFoundError('Patient not found')
  }

  return result[0]
}

export async function getPatientByNik(
  organization: Organization,
  nik: string,
) {
  const result = await db
    .select()
    .from(patients)
    .where(
      and(
        eq(patients.nik, nik),
        eq(patients.satusehatOrganization, organization),
      ),
    )
    .limit(1)

  return result[0] ?? null
}

function mergeIdentifiers(
  localIdentifiers: PatientPayload['identifier'],
  remoteIdentifiers?: PatientPayload['identifier'],
) {
  if (!remoteIdentifiers || !Array.isArray(remoteIdentifiers)) {
    return localIdentifiers
  }
  const merged = [...localIdentifiers]
  for (const rid of remoteIdentifiers) {
    const isNik = rid.system === 'https://fhir.kemkes.go.id/id/nik'
    const alreadyExists = merged.some((item) => item.system === rid.system)
    if (!isNik && !alreadyExists) {
      merged.push(rid)
    }
  }
  return merged
}

export async function createPatient(
  organization: Organization,
  payload: PatientPayload,
) {
  const nik = identifierValue(
    payload.identifier,
    'https://fhir.kemkes.go.id/id/nik',
  )
  const nikIbu = identifierValue(
    payload.identifier,
    'https://fhir.kemkes.go.id/id/nik-ibu',
  )
  const existingPatient = nik
    ? await db.query.patients.findFirst({
        where: eq(patients.nik, nik),
      })
    : undefined

  if (existingPatient?.satusehatId) {
    throw new PatientConflictError('Patient with this NIK already exists')
  }

  if (
    existingPatient &&
    existingPatient.satusehatOrganization !== organization
  ) {
    throw new PatientConflictError(
      'Patient with this NIK belongs to another organization',
    )
  }

  const localPatient =
    existingPatient ??
    (
      await db
        .insert(patients)
        .values(toDatabaseValues(organization, payload))
        .returning()
    )[0]

  if (existingPatient) {
    logger.info('patient.remote_sync_retried', {
      patientId: localPatient.id,
      organization,
    })
  }

  try {
    let remotePatientBody: Record<string, unknown> | undefined

    // 1. First, search if the patient is already registered in SATUSEHAT
    if (nik) {
      remotePatientBody = await getSatusehatPatientByNik(organization, nik)
    } else if (nikIbu) {
      remotePatientBody = await getSatusehatPatientByNikIbu(
        organization,
        nikIbu,
      )
    }

    // 2. If not found by identifier and demographics are present, search by demographics
    if (!remotePatientBody && payload.birthDate) {
      const nameText = getNameText(payload.name)
      remotePatientBody = await getSatusehatPatientByDemographics(
        organization,
        {
          name: nameText,
          birthDate: payload.birthDate,
          gender: payload.gender,
        },
      )
    }

    // 3. If still not found in SATUSEHAT, create new Patient in SATUSEHAT
    if (!remotePatientBody) {
      try {
        const remoteResponse = await createSatusehatPatient(
          organization,
          withoutLocalFields(payload),
        )
        remotePatientBody = remoteResponse.body
      } catch (createError) {
        // Fallback: if SATUSEHAT returned an error indicating patient already exists, retry search
        if (nik) {
          remotePatientBody = await getSatusehatPatientByNik(organization, nik)
        }
        if (!remotePatientBody) {
          throw createError
        }
      }
    }

    const remotePatient = parseRemotePatient(remotePatientBody)
    const mergedIdentifier = mergeIdentifiers(
      payload.identifier,
      remotePatient.identifier,
    )

    const [syncedPatient] = await db
      .update(patients)
      .set({
        satusehatId: remotePatient.id ?? null,
        meta: remotePatient.meta ?? localPatient.meta ?? null,
        identifier: mergedIdentifier,
        satusehatLastSyncedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(patients.id, localPatient.id))
      .returning()

    logger.success('patient.created_and_synced', {
      patientId: localPatient.id,
      organization,
    })

    return syncedPatient
  } catch (error) {
    const reason = error instanceof Error ? `: ${error.message}` : ''
    logger.error('patient.local_created_remote_sync_failed', {
      patientId: localPatient.id,
      organization,
      error: error instanceof Error ? error.message : String(error),
    })
    throw new PatientSyncError(
      `Patient saved locally but SATUSEHAT synchronization failed${reason}`,
      localPatient.id,
    )
  }
}

export async function updatePatient(
  organization: Organization,
  patientId: string,
  payload: PatientPayload,
) {
  const existing = await getPatient(organization, patientId)

  if (!existing.satusehatId) {
    throw new PatientConflictError(
      'Patient has no SATUSEHAT ID and cannot be updated remotely',
    )
  }

  const remotePayload = {
    ...withoutLocalFields(payload),
    id: existing.satusehatId,
  }

  try {
    const remoteResponse = await updateSatusehatPatient(
      organization,
      existing.satusehatId,
      remotePayload,
    )
    const remotePatient = parseRemotePatient(remoteResponse.body)
    const [updatedPatient] = await db
      .update(patients)
      .set(toDatabaseValues(organization, remotePatient, new Date()))
      .where(eq(patients.id, patientId))
      .returning()

    logger.success('patient.updated_and_synced', { patientId, organization })
    return updatedPatient
  } catch (error) {
    const reason = error instanceof Error ? `: ${error.message}` : ''
    logger.error('patient.update_remote_sync_failed', {
      patientId,
      organization,
      error: error instanceof Error ? error.message : String(error),
    })
    throw new PatientSyncError(
      `Patient update failed in SATUSEHAT; local data was not changed${reason}`,
      patientId,
    )
  }
}

export async function deletePatient(
  organization: Organization,
  patientId: string,
) {
  const existing = await getPatient(organization, patientId)

  if (existing.satusehatId) {
    throw new PatientConflictError(
      'Synchronized patients cannot be deleted because SATUSEHAT Patient DELETE is not supported',
    )
  }

  await db
    .delete(patients)
    .where(
      and(
        eq(patients.id, patientId),
        eq(patients.satusehatOrganization, organization),
      ),
    )
  logger.success('patient.deleted', { patientId, organization })
}

import { and, eq } from 'drizzle-orm'

import { getSatusehatCredentials, type SatusehatOrganization } from '#/config/account-seed'
import { POLIKLINIK_LIST } from '#/config/poliklinik'
import { db } from '#/db'
import { facilities, hospitalProfiles, user } from '#/db/schema'
import { logger } from '#/lib/logger'
import {
  createSatusehatLocation,
  getSatusehatOrganization,
  updateSatusehatLocation,
  updateSatusehatOrganization,
} from './satusehat.service'

export type CreateFacilityPayload = {
  name: string
  identifier: string
  description?: string
  physicalType?: string
  doctorIds?: string[]
}

export type UpdateFacilityPayload = {
  name?: string
  identifier?: string
  description?: string
  physicalType?: string
  status?: 'active' | 'suspended' | 'inactive'
  doctorIds?: string[]
}

export type UpdateHospitalProfilePayload = {
  name: string
  phone?: string
  email?: string
  address?: string
  city?: string
  postalCode?: string
  active?: boolean
}

// 1. Get or seed default facilities for an organization
export async function listFacilities(organization: SatusehatOrganization) {
  let existing = await db
    .select()
    .from(facilities)
    .where(eq(facilities.satusehatOrganization, organization))
    .orderBy(facilities.createdAt)

  if (existing.length === 0) {
    // Seed initial facilities from POLIKLINIK_LIST
    const defaultList = POLIKLINIK_LIST[organization] || POLIKLINIK_LIST.A
    const doctors = await listHospitalDoctors(organization)

    const seedEntries = defaultList.map((poli) => {
      // Find matching doctor if available
      const matchingDoctor = doctors.find((doc) => {
        const nameLower = doc.name.toLowerCase()
        const emailLower = doc.email.toLowerCase()
        if (poli.identifier === 'POLI-UMUM' && (nameLower.includes('umum') || emailLower.includes('umum'))) return true
        if (poli.identifier === 'POLI-GIGI' && (nameLower.includes('gigi') || emailLower.includes('gigi'))) return true
        if (poli.identifier === 'POLI-ANAK' && (nameLower.includes('anak') || emailLower.includes('anak'))) return true
        if (poli.identifier === 'POLI-PENYAKIT-DALAM' && (nameLower.includes('penyakit') || emailLower.includes('penyakit'))) return true
        if (poli.identifier === 'POLI-KEBIDANAN' && (nameLower.includes('kebidanan') || emailLower.includes('kebidanan'))) return true
        return false
      })

      return {
        satusehatOrganization: organization,
        satusehatLocationId: poli.locationId,
        identifier: poli.identifier,
        name: poli.name,
        description: `Pelayanan ${poli.name}`,
        physicalType: 'ro',
        status: 'active',
        doctorIds: matchingDoctor ? [matchingDoctor.id] : [],
        doctorNames: matchingDoctor ? [matchingDoctor.name] : [],
        satusehatLastSyncedAt: new Date(),
      }
    })

    if (seedEntries.length > 0) {
      existing = await db.insert(facilities).values(seedEntries).returning()
    }
  }

  return existing
}

// 2. List Doctors available in the Hospital
export async function listHospitalDoctors(organization: SatusehatOrganization) {
  const doctors = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      satusehatOrganization: user.satusehatOrganization,
    })
    .from(user)
    .where(
      and(
        eq(user.role, 'dokter'),
        eq(user.satusehatOrganization, organization),
      ),
    )

  return doctors
}

// 3. Create a new Facility / Poli (Syncs with SATUSEHAT Location)
export async function createFacility(
  organization: SatusehatOrganization,
  payload: CreateFacilityPayload,
) {
  const credentials = getSatusehatCredentials(organization)
  const identifierSystem = `http://sys-ids.kemkes.go.id/location/${credentials.organizationId}`

  let satusehatLocationId: string | null = null

  // 1. Create Location in SATUSEHAT
  try {
    const fhirLocationPayload = {
      resourceType: 'Location',
      identifier: [{ system: identifierSystem, value: payload.identifier.trim().toUpperCase() }],
      status: 'active',
      name: payload.name.trim(),
      description: payload.description || payload.name.trim(),
      mode: 'instance',
      physicalType: {
        coding: [
          {
            system: 'http://terminology.hl7.org/CodeSystem/location-physical-type',
            code: payload.physicalType || 'ro',
            display: payload.physicalType === 'bu' ? 'Building' : 'Room',
          },
        ],
      },
      managingOrganization: {
        reference: `Organization/${credentials.organizationId}`,
      },
    }

    const ssRes = await createSatusehatLocation(organization, fhirLocationPayload)
    if (ssRes.body.id && typeof ssRes.body.id === 'string') {
      satusehatLocationId = ssRes.body.id
    }
  } catch (err) {
    logger.warn('admin_it.satusehat_location_create_warning', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  // 2. Get Doctor names for assigned doctors
  let doctorNames: string[] = []
  if (payload.doctorIds && payload.doctorIds.length > 0) {
    const allDocs = await listHospitalDoctors(organization)
    doctorNames = allDocs
      .filter((d) => payload.doctorIds?.includes(d.id))
      .map((d) => d.name)
  }

  // 3. Insert into database
  const [created] = await db
    .insert(facilities)
    .values({
      satusehatOrganization: organization,
      satusehatLocationId,
      identifier: payload.identifier.trim().toUpperCase(),
      name: payload.name.trim(),
      description: payload.description || `Pelayanan ${payload.name.trim()}`,
      physicalType: payload.physicalType || 'ro',
      status: 'active',
      doctorIds: payload.doctorIds ?? [],
      doctorNames,
      satusehatLastSyncedAt: satusehatLocationId ? new Date() : null,
    })
    .returning()

  logger.success('admin_it.facility_created', {
    organization,
    facilityId: created.id,
    identifier: created.identifier,
    satusehatLocationId: created.satusehatLocationId,
  })

  return created
}

// 4. Update an existing Facility / Poli (Syncs with SATUSEHAT Location)
export async function updateFacility(
  organization: SatusehatOrganization,
  facilityId: string,
  payload: UpdateFacilityPayload,
) {
  const [existing] = await db
    .select()
    .from(facilities)
    .where(
      and(
        eq(facilities.id, facilityId),
        eq(facilities.satusehatOrganization, organization),
      ),
    )

  if (!existing) {
    throw new Error('Fasilitas tidak ditemukan')
  }

  const credentials = getSatusehatCredentials(organization)
  const identifierSystem = `http://sys-ids.kemkes.go.id/location/${credentials.organizationId}`
  const targetIdentifier = payload.identifier ? payload.identifier.trim().toUpperCase() : existing.identifier
  const targetName = payload.name ? payload.name.trim() : existing.name
  const targetStatus = payload.status || existing.status
  const targetPhysicalType = payload.physicalType || existing.physicalType

  // 1. Sync update to SATUSEHAT if locationId exists
  if (existing.satusehatLocationId) {
    try {
      const fhirUpdatePayload = {
        resourceType: 'Location',
        id: existing.satusehatLocationId,
        identifier: [{ system: identifierSystem, value: targetIdentifier }],
        status: targetStatus,
        name: targetName,
        description: payload.description || existing.description || targetName,
        mode: 'instance',
        physicalType: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/location-physical-type',
              code: targetPhysicalType,
              display: targetPhysicalType === 'bu' ? 'Building' : 'Room',
            },
          ],
        },
        managingOrganization: {
          reference: `Organization/${credentials.organizationId}`,
        },
      }

      await updateSatusehatLocation(
        organization,
        existing.satusehatLocationId,
        fhirUpdatePayload,
      )
    } catch (err) {
      logger.warn('admin_it.satusehat_location_update_warning', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  // 2. Resolve Doctor names
  let doctorNames = existing.doctorNames ?? []
  if (payload.doctorIds !== undefined) {
    const allDocs = await listHospitalDoctors(organization)
    doctorNames = allDocs
      .filter((d) => payload.doctorIds?.includes(d.id))
      .map((d) => d.name)
  }

  // 3. Update DB
  const [updated] = await db
    .update(facilities)
    .set({
      identifier: targetIdentifier,
      name: targetName,
      description: payload.description !== undefined ? payload.description : existing.description,
      physicalType: targetPhysicalType,
      status: targetStatus,
      doctorIds: payload.doctorIds !== undefined ? payload.doctorIds : existing.doctorIds,
      doctorNames,
      satusehatLastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(facilities.id, facilityId))
    .returning()

  logger.success('admin_it.facility_updated', {
    organization,
    facilityId: updated.id,
    identifier: updated.identifier,
    status: updated.status,
  })

  return updated
}

// 5. Delete or Deactivate Facility (Sets status to inactive in SATUSEHAT)
export async function deleteFacility(
  organization: SatusehatOrganization,
  facilityId: string,
) {
  const [existing] = await db
    .select()
    .from(facilities)
    .where(
      and(
        eq(facilities.id, facilityId),
        eq(facilities.satusehatOrganization, organization),
      ),
    )

  if (!existing) {
    throw new Error('Fasilitas tidak ditemukan')
  }

  const credentials = getSatusehatCredentials(organization)
  const identifierSystem = `http://sys-ids.kemkes.go.id/location/${credentials.organizationId}`

  // 1. Mark inactive in SATUSEHAT
  if (existing.satusehatLocationId) {
    try {
      const fhirDeactivatePayload = {
        resourceType: 'Location',
        id: existing.satusehatLocationId,
        identifier: [{ system: identifierSystem, value: existing.identifier }],
        status: 'inactive',
        name: existing.name,
        description: existing.description,
        mode: 'instance',
        physicalType: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/location-physical-type',
              code: existing.physicalType || 'ro',
              display: existing.physicalType === 'bu' ? 'Building' : 'Room',
            },
          ],
        },
        managingOrganization: {
          reference: `Organization/${credentials.organizationId}`,
        },
      }

      await updateSatusehatLocation(
        organization,
        existing.satusehatLocationId,
        fhirDeactivatePayload,
      )
    } catch (err) {
      logger.warn('admin_it.satusehat_location_deactivate_warning', {
        error: err instanceof Error ? err.message : String(err),
      })
    }
  }

  // 2. Delete from DB
  await db.delete(facilities).where(eq(facilities.id, facilityId))

  logger.success('admin_it.facility_deleted', {
    organization,
    facilityId,
    name: existing.name,
  })

  return { success: true, deletedId: facilityId, name: existing.name }
}

// 6. Get Hospital Profile (from DB / SATUSEHAT Organization)
export async function getHospitalProfile(organization: SatusehatOrganization) {
  const credentials = getSatusehatCredentials(organization)

  const [existingProfile] = await db
    .select()
    .from(hospitalProfiles)
    .where(eq(hospitalProfiles.satusehatOrganization, organization))

  if (existingProfile) {
    return existingProfile
  }

  // Try fetching Organization resource from SATUSEHAT
  let orgName = organization === 'A' ? 'Rumah Sakit A (Fasilitas Utama)' : 'Rumah Sakit B (Fasilitas Rujukan)'
  let phone = '+6281227107395'
  let email = organization === 'A' ? 'admin@rsa.local' : 'admin@rsb.local'
  let address = 'Jl. Kesehatan No. 1, Jakarta'
  let city = 'Jakarta Pusat'
  let postalCode = '10110'
  let active = true

  try {
    const remoteOrg = await getSatusehatOrganization(organization)
    if (remoteOrg) {
      if (typeof remoteOrg.name === 'string') orgName = remoteOrg.name
      if (typeof remoteOrg.active === 'boolean') active = remoteOrg.active
      if (Array.isArray(remoteOrg.telecom)) {
        for (const t of remoteOrg.telecom as Array<{ system?: string; value?: string }>) {
          if (t.system === 'phone' && t.value) phone = t.value
          if (t.system === 'email' && t.value) email = t.value
        }
      }
      if (Array.isArray(remoteOrg.address) && remoteOrg.address[0]) {
        const addr = remoteOrg.address[0] as { line?: string[]; city?: string; postalCode?: string }
        if (Array.isArray(addr.line) && addr.line[0]) address = addr.line[0]
        if (addr.city) city = addr.city
        if (addr.postalCode) postalCode = addr.postalCode
      }
    }
  } catch {
    // fallback
  }

  const [createdProfile] = await db
    .insert(hospitalProfiles)
    .values({
      satusehatOrganization: organization,
      satusehatOrgId: credentials.organizationId,
      name: orgName,
      phone,
      email,
      address,
      city,
      postalCode,
      active,
      satusehatLastSyncedAt: new Date(),
    })
    .returning()

  return createdProfile
}

// 7. Update Hospital Profile (Syncs with SATUSEHAT Organization)
export async function updateHospitalProfile(
  organization: SatusehatOrganization,
  payload: UpdateHospitalProfilePayload,
) {
  const credentials = getSatusehatCredentials(organization)
  const currentProfile = await getHospitalProfile(organization)

  const active = payload.active !== undefined ? payload.active : currentProfile.active
  const phone = payload.phone !== undefined ? payload.phone : currentProfile.phone
  const email = payload.email !== undefined ? payload.email : currentProfile.email
  const address = payload.address !== undefined ? payload.address : currentProfile.address
  const city = payload.city !== undefined ? payload.city : currentProfile.city
  const postalCode = payload.postalCode !== undefined ? payload.postalCode : currentProfile.postalCode

  // 1. Sync to SATUSEHAT
  try {
    const fhirOrgPayload = {
      resourceType: 'Organization',
      id: credentials.organizationId,
      active,
      name: payload.name.trim(),
      telecom: [
        ...(phone ? [{ system: 'phone', use: 'work', value: phone }] : []),
        ...(email ? [{ system: 'email', use: 'work', value: email }] : []),
      ],
      address: [
        {
          use: 'work',
          type: 'both',
          line: [address || 'Jl. Kesehatan No. 1'],
          city: city || 'Jakarta',
          postalCode: postalCode || '10110',
          country: 'ID',
        },
      ],
    }

    await updateSatusehatOrganization(
      organization,
      credentials.organizationId,
      fhirOrgPayload,
    )
  } catch (err) {
    logger.warn('admin_it.satusehat_org_update_warning', {
      error: err instanceof Error ? err.message : String(err),
    })
  }

  // 2. Update DB
  const [updated] = await db
    .update(hospitalProfiles)
    .set({
      name: payload.name.trim(),
      phone,
      email,
      address,
      city,
      postalCode,
      active,
      satusehatLastSyncedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(hospitalProfiles.satusehatOrganization, organization))
    .returning()

  logger.success('admin_it.hospital_profile_updated', {
    organization,
    name: updated.name,
    orgId: updated.satusehatOrgId,
  })

  return updated
}

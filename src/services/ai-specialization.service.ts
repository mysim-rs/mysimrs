// #AiSpecializationTriageHelper

import type { SatusehatOrganization } from '#/config/account-seed'
import { db } from '#/db'
import { facilities } from '#/db/schema'
import { and, eq } from 'drizzle-orm'
import { logger } from '#/lib/logger'
import { TENANTS } from '#/lib/tenant'

export interface ActiveSpecialization {
  identifier: string
  name: string
  description?: string | null
  doctors?: string[]
}

export interface ActiveSpecializationResult {
  hospitalName: string
  organization: SatusehatOrganization
  count: number
  specializations: ActiveSpecialization[]
  responseText: string
}

export async function getActiveSpecializationsForTenant(
  organization: SatusehatOrganization,
): Promise<ActiveSpecializationResult> {
  const tenant = TENANTS[organization]

  logger.info('ai_specialization.fetch_started', { organization })

  const activeFacilities = await db
    .select({
      id: facilities.id,
      identifier: facilities.identifier,
      name: facilities.name,
      description: facilities.description,
      status: facilities.status,
      doctorNames: facilities.doctorNames,
    })
    .from(facilities)
    .where(
      and(
        eq(facilities.satusehatOrganization, organization),
        eq(facilities.status, 'active'),
      ),
    )
    .orderBy(facilities.name)

  const specializations: ActiveSpecialization[] = activeFacilities.map((f) => ({
    identifier: f.identifier,
    name: f.name,
    description: f.description,
    doctors: (f.doctorNames as string[]) || [],
  }))

  const lines = specializations.map((s) => {
    const docInfo = s.doctors && s.doctors.length > 0 ? ` (Dokter: ${s.doctors.join(', ')})` : ''
    return `• **${s.name}** (${s.identifier})${docInfo}`
  })

  const responseText =
    specializations.length > 0
      ? `Berikut daftar layanan poliklinik dan spesialisasi aktif yang tersedia di **${tenant.name}**:\n\n${lines.join(
          '\n',
        )}\n\nApakah ada spesialisasi atau poliklinik tertentu yang ingin Anda tanyakan jadwal praktiknya?`
      : `Saat ini belum ada poliklinik/spesialisasi aktif yang terdaftar di **${tenant.name}**.\n\nSilakan hubungi Customer Service kami di **${tenant.phone}** untuk informasi lebih lanjut.`

  logger.success('ai_specialization.fetch_completed', {
    organization,
    count: specializations.length,
  })

  return {
    hospitalName: tenant.name,
    organization,
    count: specializations.length,
    specializations,
    responseText,
  }
}

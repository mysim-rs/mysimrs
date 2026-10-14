// #AiTeleconsultationService

import type { SatusehatOrganization } from '#/config/account-seed'
import { logger } from '#/lib/logger'
import { TENANTS, type TenantInfo } from '#/lib/tenant'

export interface TeleconsultationInfoResult {
  hospitalName: string
  organization: SatusehatOrganization
  isAvailable: boolean
  serviceDetails?: {
    platformName?: string
    hours?: string
    officialUrl?: string
    instructions?: string
  }
  responseText: string
}

export function getOfficialTeleconsultationInfo(
  organization: SatusehatOrganization,
): TeleconsultationInfoResult {
  const tenant: TenantInfo = TENANTS[organization]

  logger.info('ai_teleconsultation.check_started', { organization })

  const teleService = tenant.teleconsultation

  if (!teleService || !teleService.available) {
    logger.info('ai_teleconsultation.service_not_available', { organization })

    const responseText = `Mohon maaf, saat ini layanan telekonsultasi online **belum tersedia** secara resmi di **${tenant.name}**.\n\nUntuk mendapatkan pelayanan medis, Anda dapat langsung mendaftar pemeriksaan tatap muka di poliklinik kami atau menghubungi Customer Service di **${tenant.phone}**.\n\n*Catatan: Sistem kami tidak menyediakan tautan atau jadwal telekonsultasi tidak resmi demi keamanan data medis pasien.*`

    return {
      hospitalName: tenant.name,
      organization,
      isAvailable: false,
      responseText,
    }
  }

  logger.success('ai_teleconsultation.service_available', {
    organization,
    platform: teleService.platformName,
  })

  const lines = [
    `Layanan telekonsultasi resmi di **${tenant.name}** saat ini **tersedia**:`,
    teleService.platformName ? `• Layanan: **${teleService.platformName}**` : '',
    teleService.hours ? `• Jam Operasional: **${teleService.hours}**` : '',
    teleService.officialUrl ? `• Portal Resmi: ${teleService.officialUrl}` : '',
    teleService.instructions ? `• Panduan: ${teleService.instructions}` : '',
    `\nUntuk bantuan lebih lanjut atau pendaftaran telekonsultasi, silakan hubungi kontak resmi kami di **${tenant.phone}**.`,
  ].filter(Boolean)

  return {
    hospitalName: tenant.name,
    organization,
    isAvailable: true,
    serviceDetails: {
      platformName: teleService.platformName,
      hours: teleService.hours,
      officialUrl: teleService.officialUrl,
      instructions: teleService.instructions,
    },
    responseText: lines.join('\n'),
  }
}

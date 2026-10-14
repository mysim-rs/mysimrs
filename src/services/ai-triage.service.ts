// #AiTriageService

import type { SatusehatOrganization } from '#/config/account-seed'
import { db } from '#/db'
import { facilities } from '#/db/schema'
import { and, eq } from 'drizzle-orm'
import {
  checkRedFlagEmergency,
  matchPoliFromComplaint,
} from '#/helpers/ai-triage-direction.helper'
import { logger } from '#/lib/logger'
import { TENANTS } from '#/lib/tenant'
import type { ChatMessageDto } from '#/types/ai-chat'

export interface TriageEvaluationResult {
  isEmergency: boolean
  hospitalName: string
  organization: SatusehatOrganization
  complaint: string
  suggestedPoliIdentifier?: string
  suggestedPoliName?: string
  isAvailableOnTenant: boolean
  responseText: string
}

export async function evaluatePublicTriage(
  organization: SatusehatOrganization,
  complaint: string,
  setWidget?: (w: { type: ChatMessageDto['widgetType']; data: any }) => void,
): Promise<TriageEvaluationResult> {
  const tenant = TENANTS[organization]
  const cleanComplaint = complaint.trim()

  logger.info('ai_triage.evaluate_started', {
    organization,
    complaint: cleanComplaint,
  })

  // 1. Check emergency red flag symptoms first
  if (checkRedFlagEmergency(cleanComplaint)) {
    logger.warn('ai_triage.emergency_detected', {
      organization,
      complaint: cleanComplaint,
    })

    if (setWidget) {
      setWidget({
        type: 'emergency_alert',
        data: {
          emergencyPhone: tenant.emergencyPhone,
          ambulancePhone: '119',
          hospitalName: tenant.name,
          address: tenant.address,
          isEmergency: true,
        },
      })
    }

    const responseText = `⚠️ **PERINGATAN DARURAT MEDIS (TRIASE MERAH - SEGERA KE IGD)**\n\nKeluhan atau gejala yang Anda rasakan (${cleanComplaint}) menunjukkan indikasi kegawatdaruratan medis yang membutuhkan penanganan langsung oleh dokter.\n\nMohon **segera menuju Instalasi Gawat Darurat (IGD) ${tenant.name}** di alamat: ${tenant.address}, atau hubungi call center darurat/ambulans: **119** / **${tenant.emergencyPhone}** sekarang juga.`

    return {
      isEmergency: true,
      hospitalName: tenant.name,
      organization,
      complaint: cleanComplaint,
      isAvailableOnTenant: true,
      responseText,
    }
  }

  // 2. Map layman complaint to hospital poliklinik without giving diagnosis
  const matched = matchPoliFromComplaint(cleanComplaint)

  if (!matched) {
    const responseText = `Berdasarkan keluhan yang Anda sampaikan, kami menyarankan Anda berkonsultasi terlebih dahulu di **Poliklinik Umum ${tenant.name}** untuk pemeriksaan fisik awal oleh dokter.\n\n*Catatan: Arahan ini merupakan panduan triase administratif dan bukan merupakan diagnosis medis. Diagnosis pasti hanya ditentukan oleh dokter setelah pemeriksaan langsung.*`

    return {
      isEmergency: false,
      hospitalName: tenant.name,
      organization,
      complaint: cleanComplaint,
      suggestedPoliIdentifier: 'POLI-UMUM',
      suggestedPoliName: 'Poliklinik Umum',
      isAvailableOnTenant: true,
      responseText,
    }
  }

  // 3. Verify if matched poli is active in this specific tenant
  const [activeFacility] = await db
    .select()
    .from(facilities)
    .where(
      and(
        eq(facilities.satusehatOrganization, organization),
        eq(facilities.identifier, matched.identifier),
        eq(facilities.status, 'active'),
      ),
    )
    .limit(1)

  const isAvailable = Boolean(activeFacility)

  let responseText = ''
  if (isAvailable) {
    responseText = `Berdasarkan keluhan Anda, layanan poliklinik yang sesuai di **${tenant.name}** adalah **${matched.suggestedName}** (${matched.identifier}).\n\n*Catatan Penting: Arahan ini bukan merupakan diagnosis medis atau vonis penyakit. Silakan konsultasikan keluhan Anda secara langsung dengan dokter spesialis kami di poliklinik.*\n\nApakah Anda ingin mengecek jadwal praktik dokter atau langsung mendaftar antrian di ${matched.suggestedName}?`
  } else {
    responseText = `Berdasarkan keluhan Anda, layanan yang umumnya sesuai adalah **${matched.suggestedName}**. Namun, layanan tersebut saat ini **belum aktif/tersedia di ${tenant.name}**.\n\nAnda dapat berkonsultasi terlebih dahulu di **Poliklinik Umum** kami atau menghubungi Customer Service di **${tenant.phone}** untuk rujukan faskes rekanan.`
  }

  if (setWidget && isAvailable) {
    setWidget({
      type: 'quick_chips',
      data: {
        chips: [
          `Cek Jadwal ${matched.suggestedName}`,
          `Daftar ${matched.suggestedName}`,
          'Lihat Spesialisasi Lain',
        ],
      },
    })
  }

  logger.success('ai_triage.evaluate_completed', {
    organization,
    matchedPoli: matched.identifier,
    isAvailable,
  })

  return {
    isEmergency: false,
    hospitalName: tenant.name,
    organization,
    complaint: cleanComplaint,
    suggestedPoliIdentifier: matched.identifier,
    suggestedPoliName: matched.suggestedName,
    isAvailableOnTenant: isAvailable,
    responseText,
  }
}

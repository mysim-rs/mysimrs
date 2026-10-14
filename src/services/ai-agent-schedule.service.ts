// #AiAgentScheduleService

import type { SatusehatOrganization } from '#/config/account-seed'
import { formatDateString } from '#/helpers/schedule-date.helper'
import { logger } from '#/lib/logger'
import { TENANTS } from '#/lib/tenant'
import { searchPublicSchedules } from '#/services/schedule-public-search.service'
import type { ChatMessageDto } from '#/types/ai-chat'
import type { PublicScheduleSearchResult } from '#/types/schedule'

export interface AiScheduleLookupParams {
  date?: string
  query?: string
}

export interface AiScheduleLookupResult {
  hospital: string
  date: string
  dayName?: string
  query?: string
  totalCount: number
  availableCount: number
  fullCount: number
  responseText: string
  schedules: PublicScheduleSearchResult[]
}

export async function lookupDoctorSchedulesForAi(
  organization: SatusehatOrganization,
  params: AiScheduleLookupParams,
  setWidget?: (w: { type: ChatMessageDto['widgetType']; data: any }) => void,
): Promise<AiScheduleLookupResult> {
  const tenant = TENANTS[organization]
  const targetDate = params.date
    ? formatDateString(params.date)
    : formatDateString(new Date())

  logger.info('ai_agent.schedule_lookup_started', {
    organization,
    hospital: tenant.name,
    targetDate,
    query: params.query,
  })

  const results = await searchPublicSchedules(organization, {
    date: targetDate,
    query: params.query,
  })

  const available = results.filter((s) => !s.session.isFull)
  const full = results.filter((s) => s.session.isFull)
  const dayName = results[0]?.dayName || ''

  if (results.length === 0) {
    logger.warn('ai_agent.schedule_lookup_empty', {
      organization,
      targetDate,
      query: params.query,
    })

    const responseText = params.query
      ? `Mohon maaf, tidak ditemukan jadwal praktik dokter **${params.query}** untuk tanggal **${targetDate}** di **${tenant.name}**.\n\nSistem SIMRS mencatat belum ada sesi praktik dokter yang aktif pada tanggal tersebut. Silakan tanyakan tanggal lain atau hubungi Customer Service kami di **${tenant.phone}**.`
      : `Mohon maaf, tidak ditemukan jadwal dokter yang terdaftar pada tanggal **${targetDate}** di **${tenant.name}**.\n\nSilakan pilih tanggal lain atau hubungi Customer Service kami di **${tenant.phone}**.`

    return {
      hospital: tenant.name,
      date: targetDate,
      query: params.query,
      totalCount: 0,
      availableCount: 0,
      fullCount: 0,
      responseText,
      schedules: [],
    }
  }

  // 2. Format honest schedule list
  const lines = results.map((s) => {
    const quotaInfo = s.session.isFull
      ? `🔴 **[KUOTA PENUH]** (Sisa kuota: 0 pasien)`
      : `🟢 **Sisa Kuota: ${s.session.remainingQuota}** dari ${s.session.quota} pasien`

    const replacementInfo = s.isReplacement
      ? ` *(Dokter Pengganti: menggantikan ${s.originalDoctor?.name || 'Dokter Utama'})*`
      : ''

    return `• **${s.doctor.name}**${replacementInfo}\n  Poli: ${s.poli.name} (${s.poli.identifier})\n  Sesi: ${s.session.label} (${s.session.startTime} - ${s.session.endTime} WIB)\n  ${quotaInfo}`
  })

  const queryHeader = params.query ? ` (**${params.query}**)` : ''
  const responseText = `Berikut adalah jadwal praktik dokter SIMRS${queryHeader} di **${tenant.name}** untuk hari **${dayName}, ${targetDate}**:\n\n${lines.join('\n\n')}\n\nApakah Anda ingin mendaftar nomor antrian pada salah satu sesi dokter di atas? Silakan kirimkan 16 digit NIK Anda atau pilih opsi sesi.`

  // 3. Emit interactive widget options strictly from effective tenant sessions
  if (setWidget) {
    const chipOptions = results.map((s) => {
      const statusLabel = s.session.isFull
        ? `[PENUH]`
        : `Sisa ${s.session.remainingQuota}`

      return {
        scheduleId: s.id,
        label: `${s.poli.name} - ${s.doctor.name} (${s.session.label} ${s.session.startTime}-${s.session.endTime}, ${statusLabel})`,
        poliIdentifier: s.poli.identifier,
        bookingDate: s.date,
        isFull: s.session.isFull,
      }
    })

    setWidget({
      type: 'quick_chips',
      data: {
        chips: results.map(
          (s) =>
            `${s.poli.name} - ${s.doctor.name} (${s.session.label})${s.session.isFull ? ' [PENUH]' : ''}`,
        ),
        options: chipOptions,
        targetDate,
      },
    })
  }

  logger.success('ai_agent.schedule_lookup_completed', {
    organization,
    targetDate,
    totalCount: results.length,
    availableCount: available.length,
    fullCount: full.length,
  })

  return {
    hospital: tenant.name,
    date: targetDate,
    dayName,
    query: params.query,
    totalCount: results.length,
    availableCount: available.length,
    fullCount: full.length,
    responseText,
    schedules: results,
  }
}

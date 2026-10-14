// #AiAgentRouterHelper

import { extractScheduleDate, extractScheduleQuery } from '#/helpers/ai-schedule.helper'
import { checkRedFlagEmergency } from '#/helpers/ai-triage-direction.helper'

export type DetectedIntent =
  | { type: 'emergency'; symptoms: string }
  | { type: 'teleconsultation' }
  | { type: 'specialization_list' }
  | { type: 'triage_direction'; complaint: string }
  | { type: 'schedule'; date?: string; query?: string }
  | { type: 'inpatient'; patientName: string; verificationCode?: string }
  | { type: 'nik_check'; nik: string }
  | null

export function detectPreRoutingIntent(rawText: string): DetectedIntent {
  const text = (rawText || '').trim()
  const lower = text.toLowerCase()
  if (!lower) return null

  // 1. Red Flag Emergency Escalation (highest priority)
  if (checkRedFlagEmergency(lower)) {
    return { type: 'emergency', symptoms: text }
  }

  // 2. Telekonsultasi / Layanan Online
  const isTeleQuery =
    lower.includes('telekonsultasi') ||
    lower.includes('telemedisin') ||
    lower.includes('telemedicine') ||
    lower.includes('konsultasi online') ||
    lower.includes('konsultasi daring') ||
    lower.includes('chat dokter online') ||
    lower.includes('konsultasi jarak jauh') ||
    lower.includes('video call dokter')
  if (isTeleQuery) {
    return { type: 'teleconsultation' }
  }

  // 3. Daftar Spesialisasi / Poli yang Tersedia (bukan jadwal spesifik per tanggal)
  const isSpecializationListQuery =
    (lower.includes('spesialisasi') || lower.includes('spesialis') || lower.includes('poli')) &&
    (lower.includes('apa saja') ||
      lower.includes('daftar') ||
      lower.includes('tersedia') ||
      lower.includes('yang ada') ||
      lower.includes('layanan apa') ||
      lower.includes('fasilitas apa') ||
      lower.includes('unit apa')) &&
    !lower.includes('jadwal') &&
    !lower.includes('hari ini') &&
    !lower.includes('besok') &&
    !lower.includes('jam')
  if (isSpecializationListQuery) {
    return { type: 'specialization_list' }
  }

  // 4. Arahan Poliklinik / Triase Berdasarkan Keluhan
  const isComplaintGuidance =
    lower.includes('keluhan') ||
    lower.includes('ke poli mana') ||
    lower.includes('ke dokter apa') ||
    lower.includes('harus ke mana') ||
    lower.includes('harus ke poli apa') ||
    lower.includes('rekomendasi poli') ||
    lower.includes('arahan poli') ||
    lower.includes('saran poli') ||
    lower.includes('periksa ke mana') ||
    lower.includes('sakit perut ke mana') ||
    lower.includes('sakit kepala ke mana') ||
    lower.includes('batuk pilek ke poli apa') ||
    lower.includes('anak demam ke poli mana') ||
    lower.includes('mau usg ke mana')
  if (isComplaintGuidance) {
    return { type: 'triage_direction', complaint: text }
  }

  // 5. Jadwal Dokter & Poliklinik
  const isScheduleInquiry =
    lower.includes('jadwal') ||
    lower.includes('dokter') ||
    lower.includes('praktek') ||
    lower.includes('praktik') ||
    lower.includes('poli') ||
    lower.includes('obgyn') ||
    lower.includes('kandungan') ||
    lower.includes('kebidanan') ||
    lower.includes('hamil') ||
    lower.includes('usg') ||
    lower.includes('anak') ||
    lower.includes('pediatri') ||
    lower.includes('bayi') ||
    lower.includes('balita') ||
    lower.includes('imunisasi') ||
    lower.includes('fasilitas')
  if (isScheduleInquiry) {
    const extractedDate = extractScheduleDate(text)
    const extractedQuery = extractScheduleQuery(text)
    return { type: 'schedule', date: extractedDate, query: extractedQuery }
  }

  // 6. Cek Pasien Rawat Inap
  if (
    lower.includes('rawat inap') ||
    lower.includes('kamar') ||
    lower.includes('ruangan') ||
    lower.includes('bed') ||
    lower.includes('pasien atas nama')
  ) {
    const nameMatch = text.match(/(?:nama|pasien)\s+([a-zA-Z\s]+)/i)
    const patientName = nameMatch ? nameMatch[1].trim() : 'Pasien'
    const nikDigitsMatch = text.match(/\b\d{4,16}\b/)
    const verificationCode = nikDigitsMatch ? nikDigitsMatch[0] : undefined
    return { type: 'inpatient', patientName, verificationCode }
  }

  // 7. NIK Check
  const nikMatch = text.match(/\b\d{16}\b/)
  if (nikMatch) {
    return { type: 'nik_check', nik: nikMatch[0] }
  }

  return null
}

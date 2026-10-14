// #AiScheduleHelper

import { formatDateString } from '#/helpers/schedule-date.helper'

function addDays(base: Date, days: number): Date {
  const copy = new Date(base.getTime())
  copy.setDate(copy.getDate() + days)
  return copy
}

export function extractScheduleDate(
  text: string,
  referenceDate: Date = new Date(),
): string {
  const lower = (text || '').toLowerCase().trim()

  // Match explicit ISO date format (YYYY-MM-DD)
  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if (isoMatch) {
    return isoMatch[1]
  }

  // Relative colloquial Indonesian terms
  if (lower.includes('lusa') || lower.includes('h+2') || lower.includes('h + 2')) {
    return formatDateString(addDays(referenceDate, 2))
  }

  if (
    lower.includes('besok') ||
    lower.includes('esok') ||
    lower.includes('h+1') ||
    lower.includes('h + 1')
  ) {
    return formatDateString(addDays(referenceDate, 1))
  }

  const hPlusMatch = lower.match(/h\s*\+\s*([0-7])\b/)
  if (hPlusMatch) {
    const days = Number(hPlusMatch[1])
    return formatDateString(addDays(referenceDate, days))
  }

  // Default to today
  return formatDateString(referenceDate)
}

export function extractScheduleQuery(text: string): string | undefined {
  const lower = (text || '').toLowerCase().trim()

  // Obgyn / Kandungan / Kebidanan
  if (
    lower.includes('obgyn') ||
    lower.includes('kandungan') ||
    lower.includes('kebidanan') ||
    lower.includes('hamil') ||
    lower.includes('usg') ||
    lower.includes('spog') ||
    lower.includes('sp.og') ||
    lower.includes('melahirkan')
  ) {
    return 'obgyn'
  }

  // Anak / Pediatri
  if (
    lower.includes('anak') ||
    lower.includes('pediatri') ||
    lower.includes('bayi') ||
    lower.includes('balita') ||
    lower.includes('imunisasi') ||
    lower.includes('spa') ||
    lower.includes('sp.a')
  ) {
    return 'anak'
  }

  // Penyakit Dalam / Internis
  if (
    lower.includes('dalam') ||
    lower.includes('internis') ||
    lower.includes('sp.pd') ||
    lower.includes('sppd')
  ) {
    return 'penyakit dalam'
  }

  // Gigi & Mulut
  if (
    lower.includes('gigi') ||
    lower.includes('drg') ||
    lower.includes('mulut')
  ) {
    return 'gigi'
  }

  // Umum
  if (lower.includes('umum')) {
    return 'umum'
  }

  // Mata
  if (lower.includes('mata') || lower.includes('sp.m')) {
    return 'mata'
  }

  // Generic pattern for "dokter <specialty>" or "spesialis <specialty>"
  const docMatch = lower.match(/(?:dokter|spesialis)\s+([a-zA-Z\s]+?)(?:\s+(?:hari|tanggal|besok|lusa|h\+|\b\d{4}-|$))/)
  if (docMatch && docMatch[1]) {
    const raw = docMatch[1].trim()
    if (raw && !['yang', 'ada', 'jaga', 'praktek', 'praktik'].includes(raw)) {
      return raw
    }
  }

  return undefined
}

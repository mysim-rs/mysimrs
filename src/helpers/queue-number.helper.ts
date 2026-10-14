import {
  POLI_QUEUE_CODE_MAP,
  SESSION_QUEUE_CODE_MAP,
} from '#/constants/booking'

export function extractPoliCode(locationIdentifier: string): string {
  const normalized = locationIdentifier.trim().toUpperCase()
  if (POLI_QUEUE_CODE_MAP[normalized]) {
    return POLI_QUEUE_CODE_MAP[normalized]
  }

  const stripped = normalized.replace(/^POLI-/, '')
  return stripped.slice(0, 3) || 'POL'
}

export function extractSessionCode(sessionCode: string): string {
  const upper = sessionCode.trim().toUpperCase()
  if (SESSION_QUEUE_CODE_MAP[upper]) {
    return SESSION_QUEUE_CODE_MAP[upper]
  }
  return upper
}

export function formatSessionQueueCode(
  locationIdentifier: string,
  sessionCode: string,
  sequenceNumber: number,
): string {
  const poliCode = extractPoliCode(locationIdentifier)
  const sessCode = extractSessionCode(sessionCode)
  const padded = String(Math.max(1, sequenceNumber)).padStart(2, '0')
  return `${poliCode}-${sessCode}-${padded}`
}

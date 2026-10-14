// #AiTriageDirectionHelper

export interface TriageDirectionResult {
  isEmergency: boolean
  matchedPoliIdentifier?: string
  suggestedPoliName?: string
  disclaimer: string
  reasoning: string
}

const EMERGENCY_KEYWORDS = [
  'darurat',
  'igd',
  'ambulans',
  'ambulance',
  'pingsan',
  'tidak sadar',
  'hilang kesadaran',
  'sesak',
  'sesak napas',
  'nyeri dada',
  'serangan jantung',
  'pendarahan',
  'perdarahan',
  'pendarahan hebat',
  'perdarahan hebat',
  'kejang',
  'stroke',
  'muntah darah',
  'batuk darah',
  'tersedak berat',
  'koma',
]

export function checkRedFlagEmergency(complaintText: string): boolean {
  const lower = (complaintText || '').toLowerCase().trim()
  if (!lower) return false

  return EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw))
}

export function matchPoliFromComplaint(complaintText: string): {
  identifier: string
  suggestedName: string
  keywords: string[]
} | null {
  const lower = (complaintText || '').toLowerCase().trim()
  if (!lower) return null

  // 1. Kebidanan & Kandungan
  if (
    lower.includes('hamil') ||
    lower.includes('kandungan') ||
    lower.includes('kebidanan') ||
    lower.includes('usg') ||
    lower.includes('obgyn') ||
    lower.includes('spog') ||
    lower.includes('sp.og') ||
    lower.includes('telat haid') ||
    lower.includes('periksa kehamilan') ||
    lower.includes('melahirkan') ||
    lower.includes('mual muntah hamil')
  ) {
    return {
      identifier: 'POLI-KEBIDANAN',
      suggestedName: 'Poliklinik Kebidanan & Kandungan',
      keywords: ['hamil', 'kandungan', 'kebidanan', 'obgyn'],
    }
  }

  // 2. Anak / Pediatri
  if (
    lower.includes('anak') ||
    lower.includes('bayi') ||
    lower.includes('balita') ||
    lower.includes('imunisasi') ||
    lower.includes('pediatri') ||
    lower.includes('spa') ||
    lower.includes('sp.a') ||
    lower.includes('tumbuh kembang') ||
    lower.includes('vaksin anak')
  ) {
    return {
      identifier: 'POLI-ANAK',
      suggestedName: 'Poliklinik Anak',
      keywords: ['anak', 'bayi', 'balita', 'imunisasi'],
    }
  }

  // 3. Gigi & Mulut
  if (
    lower.includes('gigi') ||
    lower.includes('gusi') ||
    lower.includes('cabut gigi') ||
    lower.includes('tambal') ||
    lower.includes('drg') ||
    lower.includes('sakit gigi') ||
    lower.includes('karang gigi')
  ) {
    return {
      identifier: 'POLI-GIGI',
      suggestedName: 'Poliklinik Gigi & Mulut',
      keywords: ['gigi', 'gusi', 'mulut'],
    }
  }

  // 4. Penyakit Dalam
  if (
    lower.includes('lambung') ||
    lower.includes('maag') ||
    lower.includes('gerd') ||
    lower.includes('diabetes') ||
    lower.includes('gula darah') ||
    lower.includes('hipertensi') ||
    lower.includes('tensi') ||
    lower.includes('darah tinggi') ||
    lower.includes('ginjal') ||
    lower.includes('hati') ||
    lower.includes('kolesterol') ||
    lower.includes('asam urat') ||
    lower.includes('paru') ||
    lower.includes('perut') ||
    lower.includes('mual') ||
    lower.includes('muntah')
  ) {
    return {
      identifier: 'POLI-PENYAKIT-DALAM',
      suggestedName: 'Poliklinik Penyakit Dalam',
      keywords: ['lambung', 'maag', 'diabetes', 'tensi', 'ginjal'],
    }
  }

  // 5. Umum
  if (
    lower.includes('demam') ||
    lower.includes('flu') ||
    lower.includes('pilek') ||
    lower.includes('batuk') ||
    lower.includes('pusing') ||
    lower.includes('sakit kepala') ||
    lower.includes('badan lemas') ||
    lower.includes('masuk angin') ||
    lower.includes('umum')
  ) {
    return {
      identifier: 'POLI-UMUM',
      suggestedName: 'Poliklinik Umum',
      keywords: ['demam', 'batuk', 'pilek', 'pusing', 'umum'],
    }
  }

  return null
}

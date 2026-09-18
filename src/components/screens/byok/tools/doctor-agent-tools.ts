import { toast } from 'sonner'

import { searchIcd10, type Icd10Item } from '#/config/icd10-dataset'
import { broadcastQueueUpdate } from '#/lib/realtime-events'
import {
  submitAssessment,
  updateEncounterStatus,
  revisePrescription,
  reviseReferral,
  dischargeInpatient,
} from '#/services/encounter-api.service'
import type {
  EncounterItem,
  DoctorAssessmentInput,
} from '#/services/encounter-api.service'

/**
 * 1. Tool: Query ICD-10 Dinamis Berdasarkan Asesmen Dokter
 * Menggunakan pencarian semantik & sinonim lokal dari dataset ICD-10 Kemenkes
 */
export function toolQueryIcd10(query: string, limit = 5): Icd10Item[] {
  if (!query || !query.trim()) {
    return [
      {
        code: 'Z00.0',
        name: 'General medical examination',
        nameId: 'Pemeriksaan Medis Umum',
        synonyms: ['rutin', 'kontrol', 'checkup', 'pemeriksaan umum'],
      },
    ]
  }

  // 1. Try full phrase search first
  const directResults = searchIcd10(query.trim(), limit)
  if (directResults.length > 0) {
    return directResults
  }

  // 2. Aggregate relevance score across doctor's clinical words and phrases
  const words = query
    .toLowerCase()
    .split(/[^\w.-]+/)
    .filter((w) => w.length >= 3)

  const candidateScores = new Map<string, { item: Icd10Item; score: number }>()

  for (const w of words) {
    const hits = searchIcd10(w, 8)
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i]
      const weight = 10 - i
      const existing = candidateScores.get(hit.code)
      if (existing) {
        existing.score += weight
      } else {
        candidateScores.set(hit.code, { item: hit, score: weight })
      }
    }
  }

  const sorted = Array.from(candidateScores.values())
    .sort((a, b) => b.score - a.score)
    .map((c) => c.item)

  if (sorted.length > 0) {
    return sorted.slice(0, limit)
  }

  return [
    {
      code: 'Z00.0',
      name: 'General medical examination',
      nameId: 'Pemeriksaan Medis Umum',
      synonyms: ['rutin', 'kontrol', 'checkup'],
    },
  ]
}

/**
 * Standard LOINC mapping untuk observasi tanda vital SATUSEHAT
 */
export const LOINC_VITAL_SIGNS = {
  systolic: { code: '8480-6', display: 'Systolic blood pressure', unit: 'mm[Hg]' },
  diastolic: { code: '8462-4', display: 'Diastolic blood pressure', unit: 'mm[Hg]' },
  heartRate: { code: '8867-4', display: 'Heart rate', unit: '/min' },
  temperature: { code: '8310-5', display: 'Body temperature', unit: 'Cel' },
  respiratoryRate: { code: '9279-1', display: 'Respiratory rate', unit: '/min' },
}

/**
 * 2. Tool: Kirim Resep Obat ke Antrian Farmasi SIMRS (MedicationRequest SATUSEHAT)
 */
export async function toolKirimResepFarmasi(params: {
  encounter?: EncounterItem
  encounterId?: string
  patientName?: string
  prescription?: string
  prescriptionText?: string
  diagnosis?: string
  diagnosisCode?: string
  vitalSigns?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  vitals?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  notes?: string
}) {
  const encId = params.encounter?.id || params.encounterId!
  const patName = params.encounter?.patientName || params.patientName || 'Pasien'
  const rx = params.prescription || params.prescriptionText || ''
  const vs = params.vitalSigns || params.vitals

  const result = await submitAssessment({
    encounterId: encId,
    assessment: {
      sistole: vs?.sistole ?? 120,
      diastole: vs?.diastole ?? 80,
      heartRate: vs?.heartRate ?? 80,
      temperature: vs?.temperature ?? 36.5,
      respiratoryRate: vs?.respiratoryRate ?? 18,
      diagnosis: params.diagnosis || params.encounter?.complaint || 'Pemeriksaan Klinis',
      diagnosisCode: params.diagnosisCode || 'Z00.0',
      notes: params.notes || `Resep Obat: ${rx}`,
    },
    actionType: 'resep_obat',
    actionDetails: {
      prescription: rx,
    },
  })

  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId: encId,
    patientName: patName,
  })

  toast.success(`Resep untuk ${patName} berhasil dikirim ke Antrian Farmasi!`)
  return result
}

/**
 * 3. Tool: Rujukan Internal Antar Poliklinik (ServiceRequest SATUSEHAT)
 */
export async function toolRujukanInternal(params: {
  encounter?: EncounterItem
  encounterId?: string
  patientName?: string
  targetPoli: string
  referralReason?: string
  schedule?: string
  diagnosis?: string
  diagnosisCode?: string
  vitalSigns?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  vitals?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
}) {
  const encId = params.encounter?.id || params.encounterId!
  const patName = params.encounter?.patientName || params.patientName || 'Pasien'
  const vs = params.vitalSigns || params.vitals
  const reason = params.referralReason || 'Konsultasi internal poliklinik'
  const sched = params.schedule || new Date(Date.now() + 86400000).toISOString().slice(0, 10)

  const result = await submitAssessment({
    encounterId: encId,
    assessment: {
      sistole: vs?.sistole ?? 120,
      diastole: vs?.diastole ?? 80,
      heartRate: vs?.heartRate ?? 80,
      temperature: vs?.temperature ?? 36.5,
      respiratoryRate: vs?.respiratoryRate ?? 18,
      diagnosis: params.diagnosis || 'Konsul Internal Poliklinik',
      diagnosisCode: params.diagnosisCode || 'Z00.0',
      notes: `Rujukan Internal ke ${params.targetPoli}: ${reason}`,
    },
    actionType: 'rujukan_internal',
    actionDetails: {
      targetPoli: params.targetPoli,
      referralReason: reason,
      schedule: sched,
    },
  })

  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId: encId,
    patientName: patName,
  })

  toast.success(`Rujukan internal pasien ${patName} ke ${params.targetPoli} berhasil dibuat!`)
  return result
}

/**
 * 4. Tool: Rujukan Eksternal Antar Rumah Sakit (ServiceRequest SATUSEHAT Kemenkes)
 */
export async function toolRujukanEksternal(params: {
  encounter?: EncounterItem
  encounterId?: string
  patientName?: string
  targetHospital: string
  targetPoli: string
  referralReason?: string
  schedule?: string
  diagnosis?: string
  diagnosisCode?: string
  vitalSigns?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  vitals?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
}) {
  const encId = params.encounter?.id || params.encounterId!
  const patName = params.encounter?.patientName || params.patientName || 'Pasien'
  const vs = params.vitalSigns || params.vitals
  const reason = params.referralReason || 'Rujukan spesialisasi lanjutan'
  const sched = params.schedule || new Date(Date.now() + 86400000).toISOString().slice(0, 10)

  const result = await submitAssessment({
    encounterId: encId,
    assessment: {
      sistole: vs?.sistole ?? 120,
      diastole: vs?.diastole ?? 80,
      heartRate: vs?.heartRate ?? 80,
      temperature: vs?.temperature ?? 36.5,
      respiratoryRate: vs?.respiratoryRate ?? 18,
      diagnosis: params.diagnosis || 'Rujukan Faskes Lanjutan',
      diagnosisCode: params.diagnosisCode || 'Z00.0',
      notes: `Rujukan Eksternal ke ${params.targetHospital} (${params.targetPoli}): ${reason}`,
    },
    actionType: 'rujukan_eksternal',
    actionDetails: {
      targetHospital: params.targetHospital,
      targetPoli: params.targetPoli,
      referralReason: reason,
      schedule: sched,
    },
  })

  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId: encId,
    patientName: patName,
  })

  toast.success(`Rujukan eksternal pasien ${patName} ke ${params.targetHospital} berhasil dikirim!`)
  return result
}

/**
 * 5. Tool: Kirim Pasien ke Rawat Inap / Opname (Encounter Inpatient SATUSEHAT)
 */
export async function toolKirimRawatInap(params: {
  encounter?: EncounterItem
  encounterId?: string
  patientName?: string
  ward: string
  room?: string
  diagnosis?: string
  diagnosisCode?: string
  notes?: string
  vitalSigns?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  vitals?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
}) {
  const encId = params.encounter?.id || params.encounterId!
  const patName = params.encounter?.patientName || params.patientName || 'Pasien'
  const vs = params.vitalSigns || params.vitals

  const result = await submitAssessment({
    encounterId: encId,
    assessment: {
      sistole: vs?.sistole ?? 120,
      diastole: vs?.diastole ?? 80,
      heartRate: vs?.heartRate ?? 80,
      temperature: vs?.temperature ?? 36.5,
      respiratoryRate: vs?.respiratoryRate ?? 18,
      diagnosis: params.diagnosis || 'Indikasi Rawat Inap',
      diagnosisCode: params.diagnosisCode || 'Z00.0',
      notes: params.notes || `Instruksi Rawat Inap di ${params.ward}`,
    },
    actionType: 'rawat_inap',
    actionDetails: {
      ward: params.ward,
      room: params.room || 'Bed Ruangan',
      inpatientClass: 'Kelas 1',
    },
  })

  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId: encId,
    patientName: patName,
  })

  toast.success(`Pasien ${patName} berhasil didaftarkan ke Rawat Inap (${params.ward})!`)
  return result
}

/**
 * 6. Tool: Selesaikan Pasien / Pulang (Discharge Disposition SATUSEHAT)
 */
export async function toolSelesaikanPasien(params: {
  encounter?: EncounterItem
  encounterId?: string
  patientName?: string
  diagnosis?: string
  diagnosisCode?: string
  notes?: string
  vitalSigns?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
  vitals?: {
    sistole?: number
    diastole?: number
    heartRate?: number
    temperature?: number
    respiratoryRate?: number
  }
}) {
  const encId = params.encounter?.id || params.encounterId!
  const patName = params.encounter?.patientName || params.patientName || 'Pasien'
  const vs = params.vitalSigns || params.vitals

  const result = await submitAssessment({
    encounterId: encId,
    assessment: {
      sistole: vs?.sistole ?? 120,
      diastole: vs?.diastole ?? 80,
      heartRate: vs?.heartRate ?? 80,
      temperature: vs?.temperature ?? 36.5,
      respiratoryRate: vs?.respiratoryRate ?? 18,
      diagnosis: params.diagnosis || params.encounter?.complaint || 'Pemeriksaan Selesai',
      diagnosisCode: params.diagnosisCode || 'Z00.0',
      notes: params.notes || 'Pemeriksaan poliklinik selesai. Pasien pulang.',
    },
    actionType: 'none',
  })

  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId: encId,
    patientName: patName,
  })

  toast.success(`Pemeriksaan pasien ${patName} selesai & tersinkron ke SATUSEHAT!`)
  return result
}

/**
 * 7. Tool: Revisi Resep Obat setelah ada Komplain/Issue dari Farmasi
 */
export async function toolRevisiResepFarmasi(params: {
  encounterId: string
  patientName: string
  revisedPrescription: string
}) {
  const result = await revisePrescription(params.encounterId, params.revisedPrescription.trim())
  broadcastQueueUpdate({
    type: 'PRESCRIPTION_REVISED',
    encounterId: params.encounterId,
    patientName: params.patientName,
  })
  toast.success(`Revisi resep pasien ${params.patientName} berhasil dikirim ulang ke Farmasi!`)
  return result
}

/**
 * 8. Tool: Revisi Rujukan setelah ditolak oleh Rumah Sakit Tujuan
 */
export async function toolRevisiRujukan(params: {
  encounterId: string
  patientName: string
  targetHospital: string
  targetPoli: string
  schedule: string
  referralReason?: string
}) {
  const result = await reviseReferral(params.encounterId, {
    targetHospital: params.targetHospital,
    targetPoli: params.targetPoli,
    schedule: params.schedule,
    referralReason: params.referralReason,
  })
  broadcastQueueUpdate({
    type: 'QUEUE_UPDATED',
    encounterId: params.encounterId,
    patientName: params.patientName,
  })
  toast.success(`Revisi rujukan pasien ${params.patientName} berhasil dikirim!`)
  return result
}

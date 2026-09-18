import type { EncounterItem } from '#/services/encounter-api.service'

export interface ClinicalCardData {
  encounterId: string
  patientName: string
  queueNumber: string
  patientNik?: string
  locationName: string
  sistole?: number
  diastole?: number
  heartRate?: number
  temperature?: number
  respiratoryRate?: number
  diagnosis: string
  diagnosisCode: string
  prescription?: string
  actionType:
    | 'rujukan_internal'
    | 'rujukan_eksternal'
    | 'penunjang'
    | 'rawat_inap'
    | 'resep_obat'
    | 'none'
  actionDetails?: Record<string, any>
  isExecuted?: boolean
  executedAt?: string
}

export interface QuickReplyOption {
  label: string
  value: string
  action?: 'fill_input' | 'send_immediate'
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content?: string
  skills?: string[]
  patientMention?: string
  reasoning?: string
  thinking?: string
  quickReplies?: QuickReplyOption[]
  clinicalCard?: ClinicalCardData
  pharmacyReviseCard?: {
    encounterId: string
    patientName: string
    originalPrescription: string
    issueMessage: string
    revisedPrescription?: string
    isExecuted?: boolean
  }
  referralReviseCard?: {
    encounterId: string
    patientName: string
    targetHospital: string
    targetPoli: string
    schedule: string
    rejectionReason: string
    isExecuted?: boolean
  }
  steps?: Array<{
    type: 'decision' | 'write' | 'method' | 'observation' | 'reflection'
    title: string
    detail: string
    status?: 'success' | 'failed' | 'retry' | 'pending'
    targetTabId?: string
    viewLink?: string
  }>
  blockedFile?: string
  summaryTitle?: string
  bulletPoints?: Array<{ label: string; text: string }>
}

export interface ChatSession {
  id: string
  title: string
  badge: number
  updatedAt: string
  messages: ChatMessage[]
}

export interface CenterDocTab {
  id: string
  title: string
  iconType:
    | 'notebook'
    | 'compute'
    | 'markdown'
    | 'code'
    | 'notification'
    | 'patient'
    | 'history'
  fileName: string
  badge: string
  contentId: string
  unclosable?: boolean
  patientData?: EncounterItem
  historyData?: EncounterItem[]
}

export interface NotificationItem {
  id: string
  title: string
  description: string
  category: string
  summary: string
  metrics?: Array<{ label: string; value: string }>
  logs?: string[]
  recommendedAction?: string
  time: string
  read: boolean
  type: 'info' | 'success' | 'alert'
}

export interface PoliOption {
  value: string
  label: string
}

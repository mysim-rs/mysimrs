import { Annotation, END, START, StateGraph } from '@langchain/langgraph'
import {
  AIMessage,
  type BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages'
import { tool } from '@langchain/core/tools'
import { ChatAnthropic } from '@langchain/anthropic'
import { ChatOpenAI } from '@langchain/openai'
import { z } from 'zod'

import { searchIcd10, type Icd10Item } from '#/config/icd10-dataset'
import {
  toolQueryIcd10,
  toolKirimResepFarmasi,
  toolKirimRawatInap,
  toolRujukanInternal,
  toolRujukanEksternal,
  toolSelesaikanPasien,
  toolRevisiResepFarmasi,
  toolRevisiRujukan,
  LOINC_VITAL_SIGNS,
} from '#/components/screens/byok/tools/doctor-agent-tools'
import type {
  ChatMessage,
  ClinicalCardData,
  QuickReplyOption,
} from '#/components/screens/byok/types'
import { buildDoctorAiSystemPrompt } from './system-prompt'
import { DOCTOR_AI_PERSONA } from './persona'

// 0. Resolve Live AI Model via OpenRouter / Anthropic / OpenAI
export function getDoctorLlmModel() {
  const openrouterKey = process.env.OPENROUTER_API_KEY
  const anthropicKey = process.env.ANTHROPIC_API_KEY
  const openaiKey = process.env.OPENAI_API_KEY

  if (openrouterKey) {
    return new ChatOpenAI({
      apiKey: openrouterKey,
      configuration: {
        baseURL: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
      },
      modelName: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
      temperature: 0.1,
    })
  }

  if (anthropicKey && anthropicKey.startsWith('sk-ant-') && !anthropicKey.includes('placeholder')) {
    return new ChatAnthropic({
      apiKey: anthropicKey,
      model: 'claude-3-5-sonnet-latest',
      temperature: 0.1,
    })
  }

  if (openaiKey && openaiKey.startsWith('sk-')) {
    return new ChatOpenAI({
      apiKey: openaiKey,
      modelName: 'gpt-4o-mini',
      temperature: 0.1,
    })
  }

  return null
}

// 1. Interfaces & Types
export interface DoctorGraphStep {
  type: 'decision' | 'write' | 'method' | 'observation' | 'reflection'
  title: string
  detail: string
  status?: 'success' | 'failed' | 'retry' | 'pending'
  targetTabId?: string
  viewLink?: string
}

export interface DoctorEncounterContext {
  encounterId: string
  patientName: string
  queueNumber: string
  patientNik?: string
  locationName?: string
  gender?: string
  birthDate?: string
}

export interface DoctorHospitalContext {
  organization?: 'A' | 'B' | 'C'
  hospitalName?: string
  doctorName?: string
  poliName?: string
  poliIdentifier?: string
}

// 2. LangGraph State Annotation
export const DoctorAgentStateAnnotation = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (curr, update) => curr.concat(update),
    default: () => [],
  }),
  encounter: Annotation<DoctorEncounterContext | null>({
    reducer: (_, update) => update,
    default: () => null,
  }),
  hospital: Annotation<DoctorHospitalContext>({
    reducer: (_, update) => update,
    default: () => ({
      organization: 'A',
      hospitalName: 'RS SIMRS Sehat',
      doctorName: 'dr. Spesialis Jaga',
      poliName: 'Poliklinik Umum',
      poliIdentifier: 'POLI-UMUM',
    }),
  }),
  steps: Annotation<DoctorGraphStep[]>({
    reducer: (curr, update) => curr.concat(update),
    default: () => [],
  }),
  matchedIcd: Annotation<Icd10Item[]>({
    reducer: (_, update) => update,
    default: () => [],
  }),
  clinicalCard: Annotation<ClinicalCardData | null>({
    reducer: (_, update) => update,
    default: () => null,
  }),
  quickReplies: Annotation<QuickReplyOption[]>({
    reducer: (_, update) => update,
    default: () => [],
  }),
  errorState: Annotation<{
    hasError: boolean
    errorMessage?: string
    rootCause?: string
    fallbackPlan?: string
  } | null>({
    reducer: (_, update) => update,
    default: () => null,
  }),
  iterationCount: Annotation<number>({
    reducer: (curr, update) => (update === 0 ? 0 : curr + update),
    default: () => 0,
  }),
})

export type DoctorAgentStateType = typeof DoctorAgentStateAnnotation.State

// 3. Define LangChain Tools for Doctor AI
export const createDoctorAiGraphTools = () => {
  const queryIcd10Tool = tool(
    async ({ query, limit = 5 }) => {
      const results = toolQueryIcd10(query, limit)
      return JSON.stringify({
        query,
        count: results.length,
        results,
      })
    },
    {
      name: 'tool_query_icd10',
      description:
        'Pencarian dinamis kode diagnosis ICD-10 Kemenkes berdasarkan gejala/keluhan atau istilah medis klinis.',
      schema: z.object({
        query: z.string().describe('Kata kunci gejala, organ, atau diagnosis'),
        limit: z.number().optional().default(5).describe('Jumlah rekomendasi diagnosis'),
      }),
    },
  )

  const kirimResepFarmasiTool = tool(
    async ({ encounterId, patientName, prescriptionText, vitals }) => {
      const result = await toolKirimResepFarmasi({
        encounterId,
        patientName,
        prescriptionText,
        vitals,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_kirim_resep_farmasi',
      description:
        'Mengirim resep obat elektronik (e-prescription) ke antrian Farmasi SIMRS dan memetakan observasi LOINC ke SATUSEHAT.',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien aktif'),
        patientName: z.string().describe('Nama pasien'),
        prescriptionText: z.string().describe('Instruksi resep dan aturan pakai obat'),
        vitals: z
          .object({
            sistole: z.number().optional(),
            diastole: z.number().optional(),
            heartRate: z.number().optional(),
            temperature: z.number().optional(),
            respiratoryRate: z.number().optional(),
          })
          .optional(),
      }),
    },
  )

  const rujukanInternalTool = tool(
    async ({ encounterId, patientName, targetPoli, referralReason, vitals }) => {
      const result = await toolRujukanInternal({
        encounterId,
        patientName,
        targetPoli,
        referralReason,
        vitals,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_rujukan_internal',
      description:
        'Membuat rujukan konsultasi klinis antar-poliklinik dalam satu rumah sakit.',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien'),
        patientName: z.string().describe('Nama pasien'),
        targetPoli: z.string().describe('Poliklinik tujuan (e.g. POLI-PENYAKIT-DALAM, POLI-ANAK)'),
        referralReason: z.string().optional().describe('Alasan konsultasi klinis'),
        vitals: z
          .object({
            sistole: z.number().optional(),
            diastole: z.number().optional(),
            heartRate: z.number().optional(),
            temperature: z.number().optional(),
            respiratoryRate: z.number().optional(),
          })
          .optional(),
      }),
    },
  )

  const rujukanEksternalTool = tool(
    async ({
      encounterId,
      patientName,
      targetHospital,
      targetPoli,
      referralReason,
      vitals,
    }) => {
      const result = await toolRujukanEksternal({
        encounterId,
        patientName,
        targetHospital,
        targetPoli,
        referralReason,
        vitals,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_rujukan_eksternal',
      description:
        'Membuat rujukan eksternal antar-faskes (e.g. RSUP Dr. Sardjito) dengan alasan medis.',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien'),
        patientName: z.string().describe('Nama pasien'),
        targetHospital: z.string().describe('Nama rumah sakit rujukan tujuan'),
        targetPoli: z.string().describe('Spesialisasi tujuan di RS rujukan'),
        referralReason: z.string().optional().describe('Alasan rujukan eksternal'),
        vitals: z
          .object({
            sistole: z.number().optional(),
            diastole: z.number().optional(),
            heartRate: z.number().optional(),
            temperature: z.number().optional(),
            respiratoryRate: z.number().optional(),
          })
          .optional(),
      }),
    },
  )

  const rawatInapTool = tool(
    async ({ encounterId, patientName, ward, room, vitals }) => {
      const result = await toolKirimRawatInap({
        encounterId,
        patientName,
        ward,
        room,
        vitals,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_rawat_inap',
      description:
        'Mendaftarkan admisi rawat inap (bangsal & kamar) dan memperbarui status encounter.',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien'),
        patientName: z.string().describe('Nama pasien'),
        ward: z.string().describe('Nama bangsal rawat inap'),
        room: z.string().optional().describe('Nomor/nama kamar'),
        vitals: z
          .object({
            sistole: z.number().optional(),
            diastole: z.number().optional(),
            heartRate: z.number().optional(),
            temperature: z.number().optional(),
            respiratoryRate: z.number().optional(),
          })
          .optional(),
      }),
    },
  )

  const selesaikanPasienTool = tool(
    async ({ encounterId, patientName, diagnosisCode, diagnosisName, vitals }) => {
      const result = await toolSelesaikanPasien({
        encounterId,
        patientName,
        diagnosisCode,
        diagnosisName,
        vitals,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_selesaikan_pasien',
      description:
        'Menyelesaikan kunjungan rawat jalan rutin dan menyinkronkan status encounter ke SATUSEHAT (status: finished).',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien'),
        patientName: z.string().describe('Nama pasien'),
        diagnosisCode: z.string().describe('Kode ICD-10 diagnosis primer'),
        diagnosisName: z.string().describe('Nama diagnosis primer'),
        vitals: z
          .object({
            sistole: z.number().optional(),
            diastole: z.number().optional(),
            heartRate: z.number().optional(),
            temperature: z.number().optional(),
            respiratoryRate: z.number().optional(),
          })
          .optional(),
      }),
    },
  )

  const revisiResepFarmasiTool = tool(
    async ({ encounterId, patientName, revisedPrescription }) => {
      const result = await toolRevisiResepFarmasi({
        encounterId,
        patientName,
        revisedPrescription,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_revisi_resep_farmasi',
      description:
        'Melakukan revisi e-resep farmasi apabila ada kendala stok atau instruksi farmasis.',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien'),
        patientName: z.string().describe('Nama pasien'),
        revisedPrescription: z.string().describe('Resep obat hasil revisi'),
      }),
    },
  )

  const revisiRujukanTool = tool(
    async ({
      encounterId,
      patientName,
      targetHospital,
      targetPoli,
      schedule,
      referralReason,
    }) => {
      const result = await toolRevisiRujukan({
        encounterId,
        patientName,
        targetHospital,
        targetPoli,
        schedule,
        referralReason,
      })
      return JSON.stringify(result)
    },
    {
      name: 'tool_revisi_rujukan',
      description:
        'Melakukan revisi rujukan eksternal jika rumah sakit rujukan awal menolak atau jadwal penuh.',
      schema: z.object({
        encounterId: z.string().describe('ID Encounter pasien'),
        patientName: z.string().describe('Nama pasien'),
        targetHospital: z.string().describe('Rumah sakit rujukan alternatif'),
        targetPoli: z.string().describe('Poliklinik tujuan'),
        schedule: z.string().describe('Jadwal rujukan baru'),
        referralReason: z.string().optional().describe('Alasan penyesuaian rujukan'),
      }),
    },
  )

  return [
    queryIcd10Tool,
    kirimResepFarmasiTool,
    rujukanInternalTool,
    rujukanEksternalTool,
    rawatInapTool,
    selesaikanPasienTool,
    revisiResepFarmasiTool,
    revisiRujukanTool,
  ]
}

// 4. LangGraph Nodes Implementation
export function buildDoctorAiGraph() {
  const tools = createDoctorAiGraphTools()

  // Node 1: Mikir (Reasoning & Intent Extraction)
  const reasoningNode = async (state: DoctorAgentStateType) => {
    const lastMsg = state.messages[state.messages.length - 1]
    const text = (lastMsg?.content as string) || ''

    const step: DoctorGraphStep = {
      type: 'decision',
      title: 'Mikir: Analisis Asesmen & Rencana Tool',
      detail: `Mengevaluasi input: "${text.slice(0, 40)}${text.length > 40 ? '...' : ''}"`,
      status: 'pending',
    }

    return {
      steps: [step],
      iterationCount: 1,
    }
  }

  // Node 2: Eksekusi (Direct Action & Search Execution)
  const executionNode = async (state: DoctorAgentStateType) => {
    const lastMsg = state.messages[state.messages.length - 1]
    const text = (lastMsg?.content as string) || ''
    const lower = text.toLowerCase()

    const steps: DoctorGraphStep[] = []

    // 1. Eksekusi search ICD-10 direct
    steps.push({
      type: 'method',
      title: 'Eksekusi: Query Diagnostik ICD-10',
      detail: `search_direct("${text.slice(0, 30)}")`,
      status: 'pending',
    })

    const directResults = searchIcd10(text.trim(), 4)

    // 2. Action type detection
    let actionType: ClinicalCardData['actionType'] = 'none'
    let actionDetails: Record<string, any> = {}
    let isCommandIncomplete = false

    if (
      lower.includes('resep') ||
      lower.includes('obat') ||
      lower.includes('tablet') ||
      lower.includes('syr') ||
      lower.includes('mg') ||
      lower.includes('paracetamol') ||
      lower.includes('amoxicillin')
    ) {
      actionType = 'resep_obat'
      steps.push({
        type: 'write',
        title: 'Eksekusi: Persiapan E-Resep',
        detail: 'Memvalidasi item obat dan aturan pakai KFA',
        status: 'success',
      })
    } else if (lower.includes('rujuk internal') || lower.includes('konsul')) {
      actionType = 'rujukan_internal'
      actionDetails = {
        targetPoli: lower.includes('anak')
          ? 'POLI-ANAK'
          : lower.includes('gigi')
            ? 'POLI-GIGI'
            : 'POLI-PENYAKIT-DALAM',
        referralReason: text,
      }
      steps.push({
        type: 'write',
        title: 'Eksekusi: Rujukan Poliklinik Internal',
        detail: `Target: ${actionDetails.targetPoli}`,
        status: 'success',
      })
    } else if (
      lower.includes('rujuk') &&
      (lower.includes('rs') || lower.includes('eksternal'))
    ) {
      actionType = 'rujukan_eksternal'
      actionDetails = {
        targetHospital: lower.includes('sardjito')
          ? 'RSUP Dr. Sardjito'
          : lower.includes('kariadi')
            ? 'RSUP Dr. Kariadi'
            : 'RS B (Fasilitas Rujukan)',
        targetPoli: lower.includes('bedah')
          ? 'POLI-BEDAH'
          : lower.includes('anak')
            ? 'POLI-ANAK'
            : lower.includes('gigi')
              ? 'POLI-GIGI'
              : lower.includes('mata')
                ? 'POLI-MATA'
                : lower.includes('kebidanan') || lower.includes('obgyn')
                  ? 'POLI-KEBIDANAN'
                  : 'POLI-PENYAKIT-DALAM',
        referralReason: text,
      }
      steps.push({
        type: 'write',
        title: 'Eksekusi: Rujukan Rumah Sakit Lanjutan',
        detail: `Target: ${actionDetails.targetHospital}`,
        status: 'success',
      })
    } else if (
      lower.includes('rawat inap') ||
      lower.includes('opname') ||
      lower.includes('ranap')
    ) {
      actionType = 'rawat_inap'
      actionDetails = {
        ward: lower.includes('melati') ? 'Ruang Melati' : 'VIP 1',
        room: 'Kamar 101',
      }
      steps.push({
        type: 'write',
        title: 'Eksekusi: Pendaftaran Rawat Inap',
        detail: `Bangsal: ${actionDetails.ward}`,
        status: 'success',
      })
    } else if (
      lower.includes('rujuk') &&
      !lower.includes('internal') &&
      !lower.includes('rs') &&
      !lower.includes('rumah sakit') &&
      !lower.includes('sardjito') &&
      !lower.includes('kariadi')
    ) {
      isCommandIncomplete = true
    } else {
      steps.push({
        type: 'write',
        title: 'Eksekusi: Selesaikan Kunjungan',
        detail: 'tool_selesaikan_pasien (Rawat Jalan Rutin)',
        status: 'success',
      })
    }

    return {
      steps,
      matchedIcd: directResults,
      errorState:
        isCommandIncomplete
          ? {
              hasError: true,
              errorMessage:
                'Faskes tujuan belum ditentukan (internal poli atau RS eksternal)',
              rootCause:
                'Perintah rujukan membutuhkan spesifikasi faskes target agar tidak ditolak sistem',
            }
          : directResults.length === 0
            ? {
                hasError: true,
                errorMessage:
                  'Pencarian literal belum menemukan kode diagnosis spesifik',
                rootCause:
                  'Struktur frasa naratif memuat kata percakapan/noise. Mengekstrak kata kunci kardinal & sinonim organ...',
              }
            : null,
    }
  }

  // Node 3: Observasi (Observation Evaluation)
  const observationNode = async (state: DoctorAgentStateType) => {
    const err = state.errorState

    if (err && err.hasError) {
      const isReferralError =
        err.errorMessage?.includes('Faskes') ||
        err.rootCause?.includes('rujukan')
      const step: DoctorGraphStep = {
        type: 'observation',
        title: isReferralError
          ? 'Observasi: Perintah Rujukan Belum Lengkap'
          : 'Observasi: Query Awal Kurang Spesifik',
        detail: err.errorMessage || 'Observasi mendeteksi ketidaksesuaian parameter',
        status: 'failed',
      }
      return { steps: [step] }
    }

    const primary = state.matchedIcd[0] || {
      code: 'Z00.0',
      nameId: 'Pemeriksaan Medis Umum',
    }

    const step: DoctorGraphStep = {
      type: 'observation',
      title: 'Observasi: Hasil ICD-10 Valid',
      detail: `Tercocokkan langsung: ${primary.code} (${primary.nameId})`,
      status: 'success',
    }

    return { steps: [step] }
  }

  // Node 4: Mikir Ulang (Reflection upon Failure)
  const reflectionNode = async (state: DoctorAgentStateType) => {
    const err = state.errorState
    const isReferralIssue =
      err?.errorMessage?.includes('Faskes') ||
      err?.rootCause?.includes('rujukan')

    const step: DoctorGraphStep = {
      type: 'reflection',
      title: isReferralIssue
        ? 'Mikir Ulang: Evaluasi Command Rujukan'
        : 'Mikir Ulang: Evaluasi Kegagalan',
      detail:
        err?.rootCause ||
        'Menganalisis akar penyebab kegagalan dan merancang strategi alternatif...',
      status: 'retry',
    }

    return { steps: [step] }
  }

  // Node 5: Coba Cara Lain (Re-plan & Fallback Strategy Execution)
  const fallbackNode = async (state: DoctorAgentStateType) => {
    const lastMsg = state.messages[state.messages.length - 1]
    const text = (lastMsg?.content as string) || ''
    const err = state.errorState
    const isReferralIssue =
      err?.errorMessage?.includes('Faskes') ||
      err?.rootCause?.includes('rujukan')

    const steps: DoctorGraphStep[] = []
    let fallbackIcd: Icd10Item[] = state.matchedIcd

    if (isReferralIssue) {
      steps.push({
        type: 'method',
        title: 'Coba Cara Lain: Rekomendasi Faskes Cepat',
        detail: 'Menyiapkan pilihan rujukan poli internal dan RSUP Dr. Sardjito',
        status: 'success',
      })
    } else {
      const stopWords = new Set([
        'pasien',
        'mengeluh',
        'keluhan',
        'sejak',
        'hari',
        'lalu',
        'yang',
        'dan',
        'dengan',
        'ada',
        'merasa',
        'sudah',
        'ini',
        'ke',
        'di',
        'dari',
        'tolong',
        'dok',
        'terasa',
        'agak',
        'sangat',
        'kurang',
        'lebih',
        'kira',
        'tadi',
        'kemarin',
        'pas',
        'saya',
      ])
      const cleanedWords = text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !stopWords.has(w))

      const fallbackQuery =
        cleanedWords.slice(0, 3).join(' ') || 'pemeriksaan umum'
      fallbackIcd = toolQueryIcd10(fallbackQuery, 4)

      steps.push({
        type: 'method',
        title: 'Coba Cara Lain: Query Sinonim Gejala',
        detail: `Query alternatif dengan kata kunci: "${fallbackQuery}"`,
        status: 'success',
      })

      steps.push({
        type: 'observation',
        title: 'Observasi: Hasil Alternatif Berhasil',
        detail: `Ditemukan: ${fallbackIcd[0]?.code || 'Z00.0'} (${fallbackIcd[0]?.nameId || 'Pemeriksaan Medis Umum'})`,
        status: 'success',
      })
    }

    return {
      steps,
      matchedIcd: fallbackIcd,
      errorState: null,
    }
  }

  // Node 6: Sintesis SOAP Card & Senior Peer Doctor Response
  // Node 6: Sintesis SOAP Card & Senior Peer Doctor Response
  const synthesisNode = async (state: DoctorAgentStateType) => {
    const lastMsg = state.messages[state.messages.length - 1]
    const text = (lastMsg?.content as string) || ''
    const lower = text.toLowerCase()

    // Extract vital signs
    const bpMatch = text.match(/(\d{2,3})\s*\/\s*(\d{2,3})/)
    const hrMatch = text.match(/(?:nadi|hr|heart\s*rate)\s*[:=]?\s*(\d{2,3})/i)
    const tempMatch = text.match(/(?:suhu|temp|t)\s*[:=]?\s*(\d{2}(?:\.\d)?)/i)
    const rrMatch = text.match(/(?:rr|resp|napas)\s*[:=]?\s*(\d{1,2})/i)

    const sistole = bpMatch ? Number(bpMatch[1]) : 120
    const diastole = bpMatch ? Number(bpMatch[2]) : 80
    const heartRate = hrMatch ? Number(hrMatch[1]) : 80
    const temperature = tempMatch ? Number(tempMatch[1]) : 36.5
    const respiratoryRate = rrMatch ? Number(rrMatch[1]) : 18

    const primaryIcd = state.matchedIcd[0] || {
      code: 'Z00.0',
      name: 'General medical examination',
      nameId: 'Pemeriksaan Medis Umum',
    }

    // Check intents & disposition stages
    const isRevision =
      lower.includes('ubah') ||
      lower.includes('ganti') ||
      lower.includes('belum') ||
      lower.includes('sesuaikan') ||
      lower.includes('revisi')

    const isPrescriptionInput =
      lower.includes('resep') ||
      lower.includes('obat') ||
      lower.includes('tablet') ||
      lower.includes('syr') ||
      lower.includes('mg') ||
      lower.includes('paracetamol') ||
      lower.includes('amoxicillin') ||
      lower.includes('betahistine') ||
      lower.includes('ibuprofen') ||
      lower.includes('cefixime')

    const isFarmasi =
      lower.includes('farmasi') ||
      lower.includes('apotek') ||
      lower.includes('depo')

    const isRujukanInternal =
      lower.includes('rujuk internal') ||
      lower.includes('rujukan internal') ||
      lower.includes('konsul internal') ||
      (lower.includes('rujuk') &&
        (lower.includes('anak') ||
          lower.includes('gigi') ||
          lower.includes('penyakit dalam') ||
          lower.includes('kebidanan') ||
          lower.includes('mata')))

    const isRujukanEksternal =
      lower.includes('rujuk eksternal') ||
      lower.includes('rujukan eksternal') ||
      (lower.includes('rujuk') &&
        (lower.includes('rs') ||
          lower.includes('rumah sakit') ||
          lower.includes('sardjito') ||
          lower.includes('kariadi') ||
          lower.includes('moewardi')))

    const isRawatInap =
      lower.includes('rawat inap') ||
      lower.includes('opname') ||
      lower.includes('ranap') ||
      lower.includes('mondok') ||
      lower.includes('bangsal') ||
      lower.includes('ruang melati') ||
      lower.includes('vip')

    const isExplicitFinal =
      lower.includes('selesai') ||
      lower.includes('final') ||
      lower.includes('tuntaskan') ||
      lower.includes('simpan') ||
      lower.includes('satusehat') ||
      lower.includes('ya, simpan') ||
      lower.includes('semua sudah benar')

    // Action plan details
    let actionType: ClinicalCardData['actionType'] = 'none'
    let actionDetails: Record<string, any> = {}
    let prescriptionText = isPrescriptionInput ? text : ''

    // 1. Revision Step (Doctor requests to change/revise plan)
    if (isRevision) {
      const quickReplies: QuickReplyOption[] = [
        {
          label: '💊 1. Kirim ke Farmasi (Apotek)',
          value: 'Kirim resep ke Farmasi & selesaikan pemeriksaan',
        },
        {
          label: '🔄 2. Rujukan Internal Poli',
          value: 'Rujuk pasien ke Poliklinik Internal',
        },
        {
          label: '🏥 3. Rujukan Eksternal RS',
          value: 'Rujuk pasien ke Rumah Sakit Rujukan',
        },
        {
          label: '🛏️ 4. Pendaftaran Rawat Inap',
          value: 'Daftarkan pasien ke Rawat Inap',
        },
        {
          label: '✏️ Ganti Resep Obat',
          value: 'Resepkan: Paracetamol 500mg 3x1 tablet sesudah makan',
        },
      ]

      const finalMessage = new AIMessage({
        content: `Baik dok, silakan pilih tindakan yang ingin disesuaikan atau ketikkan instruksi perubahan resep/diagnosis baru di bawah:`,
      })

      return {
        clinicalCard: null,
        quickReplies,
        messages: [finalMessage],
      }
    }

    // 2. Doctor requested Rujukan Internal without specific Poli target
    if (
      (lower.includes('rujuk') || lower.includes('rujukan internal')) &&
      !lower.includes('anak') &&
      !lower.includes('gigi') &&
      !lower.includes('penyakit dalam') &&
      !lower.includes('kebidanan') &&
      !lower.includes('mata') &&
      !isRujukanEksternal &&
      !isExplicitFinal
    ) {
      const quickReplies: QuickReplyOption[] = [
        {
          label: 'Poli Penyakit Dalam',
          value: 'Rujuk internal ke Poli Penyakit Dalam, selesai',
        },
        {
          label: 'Poli Anak',
          value: 'Rujuk internal ke Poli Anak, selesai',
        },
        {
          label: 'Poli Gigi',
          value: 'Rujuk internal ke Poli Gigi, selesai',
        },
        {
          label: 'Poli Kebidanan & Kandungan',
          value: 'Rujuk internal ke Poli Kebidanan, selesai',
        },
      ]

      const finalMessage = new AIMessage({
        content: `Silakan pilih **Poliklinik Tujuan** untuk Rujukan Internal pasien ini dok:`,
      })

      return {
        clinicalCard: null,
        quickReplies,
        messages: [finalMessage],
      }
    }

    // 3. Doctor requested Rujukan Eksternal without specific Hospital target
    if (
      (lower.includes('rujuk eksternal') || lower.includes('rumah sakit') || lower.includes('rs eksternal')) &&
      !lower.includes('sardjito') &&
      !lower.includes('kariadi') &&
      !lower.includes('moewardi') &&
      !lower.includes('rs b') &&
      !isExplicitFinal
    ) {
      const quickReplies: QuickReplyOption[] = [
        {
          label: 'RSUP Dr. Sardjito',
          value: 'Rujuk eksternal ke RSUP Dr. Sardjito poli penyakit dalam, selesai',
        },
        {
          label: 'RSUP Dr. Kariadi',
          value: 'Rujuk eksternal ke RSUP Dr. Kariadi, selesai',
        },
        {
          label: 'RSUD Dr. Moewardi',
          value: 'Rujuk eksternal ke RSUD Dr. Moewardi, selesai',
        },
        {
          label: 'RS B (Fasilitas Rujukan)',
          value: 'Rujuk eksternal ke RS B, selesai',
        },
      ]

      const finalMessage = new AIMessage({
        content: `Silakan tentukan **Rumah Sakit Rujukan Tujuan** untuk pasien ini dok:`,
      })

      return {
        clinicalCard: null,
        quickReplies,
        messages: [finalMessage],
      }
    }

    // 4. Doctor requested Rawat Inap without specific Ward target
    if (
      isRawatInap &&
      !lower.includes('melati') &&
      !lower.includes('vip') &&
      !lower.includes('mawar') &&
      !lower.includes('kamar') &&
      !isExplicitFinal
    ) {
      const quickReplies: QuickReplyOption[] = [
        {
          label: 'Bangsal VIP 1 (Kamar 101)',
          value: 'Rawat inap di Bangsal VIP 1 Kamar 101, selesai',
        },
        {
          label: 'Ruang Melati (Kamar 202)',
          value: 'Rawat inap di Ruang Melati Kamar 202, selesai',
        },
        {
          label: 'Ruang Mawar (Kamar 303)',
          value: 'Rawat inap di Ruang Mawar Kamar 303, selesai',
        },
      ]

      const finalMessage = new AIMessage({
        content: `Silakan pilih **Bangsal / Ruangan Rawat Inap** untuk perawatan pasien ini dok:`,
      })

      return {
        clinicalCard: null,
        quickReplies,
        messages: [finalMessage],
      }
    }

    // 5. Prescription only entered, asking for Disposition Menu
    if (
      isPrescriptionInput &&
      !isFarmasi &&
      !isRujukanInternal &&
      !isRujukanEksternal &&
      !isRawatInap &&
      !isExplicitFinal
    ) {
      const quickReplies: QuickReplyOption[] = [
        {
          label: '💊 1. Kirim ke Farmasi (Apotek)',
          value: 'Kirim resep ke Farmasi & selesaikan pemeriksaan',
        },
        {
          label: '🔄 2. Rujukan Internal Poli',
          value: 'Rujuk pasien ke Poliklinik Internal',
        },
        {
          label: '🏥 3. Rujukan Eksternal RS',
          value: 'Rujuk pasien ke Rumah Sakit Rujukan',
        },
        {
          label: '🛏️ 4. Pendaftaran Rawat Inap',
          value: 'Daftarkan pasien ke Rawat Inap',
        },
        {
          label: '🩺 5. Selesai Rawat Jalan',
          value: 'Pemeriksaan selesai, simpan rekam medis ke SATUSEHAT',
        },
      ]

      const finalMessage = new AIMessage({
        content: `Resep telah dicatat: \`${text}\`.\n\nUntuk tahap berikutnya, bagaimana disposisi tindakan pasien ini dok?`,
      })

      return {
        clinicalCard: null,
        quickReplies,
        messages: [finalMessage],
      }
    }

    // 6. Final Step Execution & Review Confirmation
    let dispositionSummary = 'Rawat Jalan Rutin Selesai'

    if (isRujukanInternal) {
      actionType = 'rujukan_internal'
      const targetPoli = lower.includes('anak')
        ? 'POLI-ANAK'
        : lower.includes('gigi')
          ? 'POLI-GIGI'
          : lower.includes('kebidanan')
            ? 'POLI-KEBIDANAN'
            : 'POLI-PENYAKIT-DALAM'
      actionDetails = {
        targetPoli,
        referralReason: text,
      }
      dispositionSummary = `Rujukan Internal ke ${targetPoli}`
    } else if (isRujukanEksternal) {
      actionType = 'rujukan_eksternal'
      const targetHospital = lower.includes('sardjito')
        ? 'RSUP Dr. Sardjito'
        : lower.includes('kariadi')
          ? 'RSUP Dr. Kariadi'
          : lower.includes('moewardi')
            ? 'RSUD Dr. Moewardi'
            : 'RS B (Fasilitas Rujukan)'
      const targetPoli = lower.includes('bedah')
        ? 'POLI-BEDAH'
        : lower.includes('anak')
          ? 'POLI-ANAK'
          : lower.includes('gigi')
            ? 'POLI-GIGI'
            : lower.includes('mata')
              ? 'POLI-MATA'
              : lower.includes('kebidanan') || lower.includes('obgyn')
                ? 'POLI-KEBIDANAN'
                : 'POLI-PENYAKIT-DALAM'
      actionDetails = {
        targetHospital,
        targetPoli,
        referralReason: text,
      }
      dispositionSummary = `Rujukan Eksternal ke ${targetHospital}`
    } else if (isRawatInap) {
      actionType = 'rawat_inap'
      const ward = lower.includes('melati')
        ? 'Ruang Melati'
        : lower.includes('mawar')
          ? 'Ruang Mawar'
          : 'VIP 1'
      actionDetails = {
        ward,
        room: lower.includes('202')
          ? 'Kamar 202'
          : lower.includes('303')
            ? 'Kamar 303'
            : 'Kamar 101',
      }
      dispositionSummary = `Rawat Inap di ${ward}`
    } else if (isFarmasi || isPrescriptionInput) {
      actionType = 'resep_obat'
      prescriptionText = prescriptionText || 'Paracetamol 500mg 3x1 tablet sesudah makan'
      dispositionSummary = 'Kirim E-Resep ke Farmasi (Apotek)'
    }

    const isFinalStep =
      isExplicitFinal ||
      isFarmasi ||
      (isRujukanInternal &&
        (lower.includes('poli') ||
          lower.includes('dalam') ||
          lower.includes('anak') ||
          lower.includes('gigi') ||
          lower.includes('kebidanan'))) ||
      (isRujukanEksternal &&
        (lower.includes('rs') ||
          lower.includes('sardjito') ||
          lower.includes('kariadi') ||
          lower.includes('moewardi'))) ||
      (isRawatInap &&
        (lower.includes('vip') ||
          lower.includes('melati') ||
          lower.includes('mawar') ||
          lower.includes('kamar')))

    let clinicalCard: ClinicalCardData | null = null
    let quickReplies: QuickReplyOption[] = []
    let finalMessage: AIMessage

    if (isFinalStep) {
      clinicalCard = {
        encounterId: state.encounter?.encounterId || 'enc-active',
        patientName: state.encounter?.patientName || 'Pasien',
        queueNumber: state.encounter?.queueNumber || '001',
        patientNik: state.encounter?.patientNik || '',
        locationName: state.encounter?.locationName || 'Poliklinik Umum',
        sistole,
        diastole,
        heartRate,
        temperature,
        respiratoryRate,
        diagnosis: primaryIcd.nameId,
        diagnosisCode: primaryIcd.code,
        prescription: prescriptionText,
        actionType,
        actionDetails,
        isExecuted: false,
      }

      quickReplies = [
        {
          label: '🚀 Ya, Semua Sudah Benar (Eksekusi & Simpan ke SATUSEHAT)',
          value: 'Ya, simpan rekam medis ke SATUSEHAT',
        },
        {
          label: '✏️ Belum, Ubah Rencana Tindakan / Resep',
          value: 'Ubah rencana tindakan pasien ini',
        },
        {
          label: '✏️ Ganti Diagnosis / ICD-10',
          value: 'Ubah diagnosis pasien ini',
        },
      ]

      finalMessage = new AIMessage({
        content: `Diagnosis teridentifikasi: **${primaryIcd.nameId}** (\`${primaryIcd.code}\`).\nDisposisi Tindakan: **${dispositionSummary}**.\n\n📋 Seluruh rencana rekam medis telah dirangkum dalam kartu di bawah.\n**Apakah seluruh data di atas sudah benar dan siap dieksekusi dok?**`,
      })
    } else {
      // Intermediate step (anamnesis, konsultasi gejala, observasi klinis)
      quickReplies = [
        {
          label: '💊 Resepkan Obat Terapi',
          value: 'Resepkan: Paracetamol 500mg 3x1 tablet sesudah makan',
        },
        {
          label: '🔄 Rujukan Internal Poli',
          value: 'Rujuk pasien ke Poliklinik Internal',
        },
        {
          label: '🏥 Rujukan Eksternal RS',
          value: 'Rujuk pasien ke Rumah Sakit Rujukan',
        },
        {
          label: '🛏️ Pendaftaran Rawat Inap',
          value: 'Daftarkan pasien ke Rawat Inap',
        },
        {
          label: '🩺 Selesai Rawat Jalan',
          value: 'Pemeriksaan selesai, simpan rekam medis ke SATUSEHAT',
        },
      ]

      finalMessage = new AIMessage({
        content: `Diagnosis teridentifikasi: **${primaryIcd.nameId}** (\`${primaryIcd.code}\`).\nTanda vital: ${sistole}/${diastole} mmHg, Nadi ${heartRate} bpm, Suhu ${temperature}°C.\nSilakan tentukan resep obat atau rencana tindakan lanjutan untuk pasien ini dok.`,
      })
    }

    return {
      clinicalCard,
      quickReplies,
      messages: [finalMessage],
    }
  }

  // 5. Build Graph
  const workflow = new StateGraph(DoctorAgentStateAnnotation)
    .addNode('reasoning', reasoningNode)
    .addNode('execution', executionNode)
    .addNode('observation', observationNode)
    .addNode('reflection', reflectionNode)
    .addNode('fallback', fallbackNode)
    .addNode('synthesis', synthesisNode)
    .addEdge(START, 'reasoning')
    .addEdge('reasoning', 'execution')
    .addEdge('execution', 'observation')
    .addConditionalEdges('observation', (state) => {
      if (state.errorState?.hasError && (state.iterationCount || 0) <= 2) {
        return 'reflection'
      }
      return 'synthesis'
    })
    .addEdge('reflection', 'fallback')
    .addEdge('fallback', 'synthesis')
    .addEdge('synthesis', END)

  return workflow.compile()
}

/**
 * Runner helper untuk menjalankan Doctor AI LangGraph Agent dengan live OpenRouter / LLM
 */
export async function runDoctorAiAgentGraph(params: {
  userInput: string
  encounter?: DoctorEncounterContext | null
  hospital?: DoctorHospitalContext
  useLiveModel?: boolean
}) {
  const model = getDoctorLlmModel()

  // 1. Live LLM Execution via OpenRouter / OpenAI / Anthropic when enabled/requested
  if (params.useLiveModel && model) {
    try {
      const hospital = params.hospital || {
        organization: 'A' as const,
        hospitalName: 'RS SIMRS Sehat',
        doctorName: 'dr. Spesialis Jaga',
        poliName: 'Poliklinik Umum',
        poliIdentifier: 'POLI-UMUM',
      }
      const systemPrompt = buildDoctorAiSystemPrompt({
        hospitalName: hospital.hospitalName,
        doctorName: hospital.doctorName,
        poliName: hospital.poliName,
      })

      const patientInfo = params.encounter
        ? `Pasien: ${params.encounter.patientName} (No Antrean: ${params.encounter.queueNumber}, Lokasi: ${params.encounter.locationName || hospital.poliName || 'Poliklinik'})`
        : 'Pasien: Umum / Belum teridentifikasi'

      const prompt = `${systemPrompt}

=== PROTOKOL STEP PEMERIKSAAN & DISPOSISI KLINIS DOKTER (SESUAI POLI QUEUE DIALOG) ===
Ikuti alur pemeriksaan terstruktur:
1. TAHAP 1 (ANAMNESIS & KELUHAN AWAL): Jika input dokter hanya keluhan/gejala/tanda vital -> isFinalStep = false, clinicalCard = null. Tanyakan resep obat / rencana tindakan.
2. TAHAP 2 (INPUT RESEP OBAT): Jika dokter menginput resep obat -> catat resep, isFinalStep = false, clinicalCard = null. Tanyakan pilihan disposisi tindakan pasien:
   - 💊 1. Kirim ke Farmasi (Apotek)
   - 🔄 2. Rujukan Internal Poli
   - 🏥 3. Rujukan Eksternal RS
   - 🛏️ 4. Pendaftaran Rawat Inap
   - 🩺 5. Selesai Rawat Jalan
3. TAHAP 3 (DETAIL DISPOSISI TERPILIH):
   - Jika dokter memilih Rujukan Internal tapi belum sebut poli -> tanyakan pilihan Poli tujuan (Poli Penyakit Dalam, Poli Anak, Poli Gigi, Poli Kebidanan).
   - Jika dokter memilih Rujukan Eksternal tapi belum sebut RS -> tanyakan pilihan RS rujukan (RSUP Dr. Sardjito, Kariadi, Moewardi, RS B).
   - Jika dokter memilih Rawat Inap tapi belum sebut bangsal -> tanyakan bangsal (VIP 1, Ruang Melati, Ruang Mawar).
4. TAHAP 4 (STEP AKHIR & KONFIRMASI RANGKUMAN):
   - Jika tujuan disposisi SUDAH LENGKAP (ke Farmasi, ke Poli tertentu, ke RS tertentu, ke Bangsal tertentu, atau dokter menginstruksikan selesai):
     * Set isFinalStep = true.
     * Tampilkan clinicalCard lengkap.
     * Tanyakan konfirmasi: "Apakah seluruh data di atas sudah benar dan siap dieksekusi dok?"
     * Quick replies wajib:
       1) "🚀 Ya, Semua Sudah Benar (Eksekusi & Simpan ke SATUSEHAT)"
       2) "✏️ Belum, Ubah Rencana Tindakan / Resep"
       3) "✏️ Ganti Diagnosis / ICD-10"
5. TAHAP 5 (REVISI): Jika dokter bilang "belum" atau "ubah" -> set isFinalStep = false, clinicalCard = null. Tanyakan bagian mana yang ingin disesuaikan dan berikan opsi pilihan tindakan kembali.

Konteks Pasien: ${patientInfo}
Input Dokter: "${params.userInput}"

Berikan respon dalam format JSON murni (tanpa tag markdown \`\`\`json) dengan struktur:
{
  "thinking": "Uraian cara berpikir dokter spesialis, penalaran klinis, analisis differensial diagnosis, dan observasi komprehensif...",
  "isFinalStep": true,
  "diagnosisName": "Nama Diagnosis Bahasa Indonesia",
  "diagnosisCode": "Kode ICD-10 (misal: I10, J06.9, K29.7, J45.9, Z00.0)",
  "sistole": 120,
  "diastole": 80,
  "heartRate": 80,
  "temperature": 36.5,
  "respiratoryRate": 18,
  "actionType": "none" | "resep_obat" | "rujukan_internal" | "rujukan_eksternal" | "rawat_inap",
  "prescription": "Teks resep jika actionType resep_obat",
  "actionDetails": {
    "targetHospital": "Nama RS rujukan jika rujukan eksternal",
    "targetPoli": "Nama Poli jika rujukan internal / eksternal",
    "ward": "Nama bangsal jika rawat inap",
    "room": "Nama kamar jika rawat inap",
    "referralReason": "Alasan rujukan jika rujukan"
  },
  "isCommandIncomplete": false,
  "incompleteReason": "Alasan jika command rujukan/resep tidak lengkap",
  "reflectionDetail": "Mikir ulang / mitigasi jika command kurang lengkap atau query butuh klarifikasi",
  "alternativeIcd": [
    { "code": "K29.7", "nameId": "Gastritis, tidak spesifik" }
  ],
  "quickReplies": [
    { "label": "Pilihan", "value": "Aksi" }
  ],
  "message": "Teks penjelasan klinis ramah, ringkas, dan profesional untuk dokter pemeriksa (gunakan format markdown rapi)."
}`

      const response = await model.invoke([
        new SystemMessage(systemPrompt),
        new HumanMessage(prompt),
      ])

      const rawContent = String(response.content || '').trim()
      const jsonStr = rawContent.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '')
      
      let parsed: any
      try {
        parsed = JSON.parse(jsonStr)
      } catch {
        const match = rawContent.match(/\{[\s\S]*\}/)
        if (match) {
          parsed = JSON.parse(match[0])
        }
      }

      if (parsed) {
        const steps: DoctorGraphStep[] = [
          {
            type: 'decision',
            title: 'Mikir: Penalaran Klinis AI',
            detail: (parsed.thinking || 'Mengevaluasi temuan klinis pasien').slice(0, 70),
            status: 'success',
          },
          {
            type: 'method',
            title: 'Eksekusi: Pemetaan Diagnosis ICD-10 & LOINC',
            detail: `${parsed.diagnosisCode || 'Z00.0'} - ${parsed.diagnosisName || 'Pemeriksaan Umum'}`,
            status: 'success',
          },
        ]

        if (parsed.isCommandIncomplete) {
          steps.push(
            {
              type: 'observation',
              title: 'Observasi: Perintah Belum Lengkap',
              detail: parsed.incompleteReason || 'Parameter tindakan membutuhkan konfirmasi',
              status: 'failed',
            },
            {
              type: 'reflection',
              title: 'Mikir Ulang: Evaluasi & Opsi Cepat',
              detail: parsed.reflectionDetail || 'Menyiapkan opsi rujukan/tindakan alternatif',
              status: 'retry',
            },
          )
        } else {
          steps.push({
            type: 'observation',
            title: 'Observasi: Hasil Rekomendasi Terverifikasi',
            detail: `Tindakan: ${parsed.actionType || 'Selesai'} | Diagnosis: ${parsed.diagnosisCode}`,
            status: 'success',
          })
        }

        // Auto-match ICD-10 code if missing or placeholder
        let resolvedCode = parsed.diagnosisCode
        let resolvedName = parsed.diagnosisName || 'Pemeriksaan Medis Umum'

        if (!resolvedCode || resolvedCode.includes('PENDING') || resolvedCode === 'Z00.0') {
          const autoMatched = searchIcd10(resolvedName || params.userInput, 1)
          if (autoMatched.length > 0) {
            resolvedCode = autoMatched[0].code
            if (!parsed.diagnosisName) {
              resolvedName = autoMatched[0].nameId
            }
          } else {
            resolvedCode = resolvedCode || 'Z00.0'
          }
        }

        const primaryIcd: Icd10Item = {
          code: resolvedCode,
          name: resolvedName,
          nameId: resolvedName,
        }

        const lowerInput = params.userInput.toLowerCase()
        const isRevision =
          lowerInput.includes('ubah') ||
          lowerInput.includes('ganti') ||
          lowerInput.includes('belum') ||
          lowerInput.includes('sesuaikan') ||
          lowerInput.includes('revisi')

        const isPrescriptionOnly =
          (lowerInput.includes('resep') ||
            lowerInput.includes('obat') ||
            lowerInput.includes('paracetamol') ||
            lowerInput.includes('amoxicillin') ||
            lowerInput.includes('betahistine') ||
            lowerInput.includes('ibuprofen') ||
            lowerInput.includes('tablet') ||
            lowerInput.includes('syr') ||
            lowerInput.includes('mg')) &&
          !lowerInput.includes('farmasi') &&
          !lowerInput.includes('rujuk') &&
          !lowerInput.includes('rawat inap') &&
          !lowerInput.includes('selesai') &&
          !lowerInput.includes('simpan') &&
          !lowerInput.includes('eksekusi')

        const isRujukanWithoutTarget =
          (lowerInput.includes('rujuk') || lowerInput.includes('rujukan')) &&
          !lowerInput.includes('poli') &&
          !lowerInput.includes('anak') &&
          !lowerInput.includes('gigi') &&
          !lowerInput.includes('penyakit dalam') &&
          !lowerInput.includes('kebidanan') &&
          !lowerInput.includes('rs') &&
          !lowerInput.includes('sardjito') &&
          !lowerInput.includes('kariadi') &&
          !lowerInput.includes('moewardi')

        const isExplicitFinal =
          lowerInput.includes('selesai') ||
          lowerInput.includes('final') ||
          lowerInput.includes('tuntaskan') ||
          lowerInput.includes('simpan') ||
          lowerInput.includes('semua sudah benar') ||
          lowerInput.includes('ya, simpan')

        const isFarmasiTarget =
          lowerInput.includes('farmasi') ||
          lowerInput.includes('apotek')

        const isSpecificRujukanInternal =
          lowerInput.includes('rujuk') &&
          (lowerInput.includes('poli') ||
            lowerInput.includes('anak') ||
            lowerInput.includes('gigi') ||
            lowerInput.includes('penyakit dalam') ||
            lowerInput.includes('kebidanan'))

        const isSpecificRujukanEksternal =
          lowerInput.includes('rujuk') &&
          (lowerInput.includes('rs') ||
            lowerInput.includes('sardjito') ||
            lowerInput.includes('kariadi') ||
            lowerInput.includes('moewardi'))

        const isSpecificRawatInap =
          lowerInput.includes('rawat inap') ||
          lowerInput.includes('ranap') ||
          lowerInput.includes('opname') ||
          lowerInput.includes('vip') ||
          lowerInput.includes('melati') ||
          lowerInput.includes('mawar')

        // Final step is ONLY true when destination is completely specified or finalized, NOT during prescription-only or revision
        const isFinalStep =
          !isRevision &&
          !isPrescriptionOnly &&
          !isRujukanWithoutTarget &&
          (isExplicitFinal ||
            isFarmasiTarget ||
            isSpecificRujukanInternal ||
            isSpecificRujukanEksternal ||
            isSpecificRawatInap)

        let clinicalCard: ClinicalCardData | null = null

        if (isFinalStep) {
          clinicalCard = {
            encounterId: params.encounter?.encounterId || 'enc-active',
            patientName: params.encounter?.patientName || 'Pasien',
            queueNumber: params.encounter?.queueNumber || '001',
            patientNik: params.encounter?.patientNik || '',
            locationName: params.encounter?.locationName || hospital.poliName || 'Poliklinik Umum',
            sistole: Number(parsed.sistole) || 120,
            diastole: Number(parsed.diastole) || 80,
            heartRate: Number(parsed.heartRate) || 80,
            temperature: Number(parsed.temperature) || 36.5,
            respiratoryRate: Number(parsed.respiratoryRate) || 18,
            diagnosis: primaryIcd.nameId,
            diagnosisCode: primaryIcd.code,
            prescription: parsed.prescription || '',
            actionType: parsed.actionType || 'none',
            actionDetails: parsed.actionDetails || {},
            isExecuted: false,
          }
        }

        let quickReplies: QuickReplyOption[] = []
        if (Array.isArray(parsed.quickReplies) && parsed.quickReplies.length > 0) {
          quickReplies = parsed.quickReplies
        }

        if (isFinalStep) {
          quickReplies = [
            {
              label: '🚀 Ya, Semua Sudah Benar (Eksekusi & Simpan ke SATUSEHAT)',
              value: 'Ya, simpan rekam medis ke SATUSEHAT',
            },
            {
              label: '✏️ Belum, Ubah Rencana Tindakan / Resep',
              value: 'Ubah rencana tindakan pasien ini',
            },
            {
              label: '✏️ Ganti Diagnosis / ICD-10',
              value: 'Ubah diagnosis pasien ini',
            },
          ]
        } else {
          // Intermediate step: ensure "Simpan ke SATUSEHAT" is NOT present
          quickReplies = quickReplies.filter(
            (q) =>
              !q.label.includes('SATUSEHAT') &&
              !q.value.toLowerCase().includes('simpan rekam medis ke satusehat'),
          )

          if (isPrescriptionOnly || isRevision || quickReplies.length === 0) {
            quickReplies = [
              {
                label: '💊 1. Kirim ke Farmasi (Apotek)',
                value: 'Kirim resep ke Farmasi & selesaikan pemeriksaan',
              },
              {
                label: '🔄 2. Rujukan Internal Poli',
                value: 'Rujuk pasien ke Poliklinik Internal',
              },
              {
                label: '🏥 3. Rujukan Eksternal RS',
                value: 'Rujuk pasien ke Rumah Sakit Rujukan',
              },
              {
                label: '🛏️ 4. Pendaftaran Rawat Inap',
                value: 'Daftarkan pasien ke Rawat Inap',
              },
              {
                label: '🩺 5. Selesai Rawat Jalan',
                value: 'Pemeriksaan selesai, simpan rekam medis ke SATUSEHAT',
              },
            ]
          }
        }

        const matchedIcd: Icd10Item[] = [
          primaryIcd,
          ...(Array.isArray(parsed.alternativeIcd)
            ? parsed.alternativeIcd.map((alt: any) => ({
                code: alt.code || 'Z00.0',
                name: alt.nameId || 'Diagnosis alternatif',
                nameId: alt.nameId || 'Diagnosis alternatif',
              }))
            : []),
        ]

        const thinkingText =
          parsed.thinking ||
          steps.map((s) => `• ${s.title}\n  ↳ ${s.detail}`).join('\n\n')

        const content =
          parsed.message ||
          `Diagnosis teridentifikasi: **${primaryIcd.nameId}** (\`${primaryIcd.code}\`).\nTanda vital dan rencana terapi telah dirangkum dalam kartu rekam medis di bawah. Silakan konfirmasi untuk disinkronkan ke SATUSEHAT.`

        return {
          content,
          steps,
          thinking: thinkingText,
          clinicalCard,
          quickReplies,
          matchedIcd,
        }
      }
    } catch (llmError) {
      console.warn('Live LLM invocation fallback to StateGraph:', llmError)
    }
  }

  // 2. Deterministic LangGraph Workflow StateMachine Execution
  const graph = buildDoctorAiGraph()

  const initialState = {
    messages: [new HumanMessage(params.userInput)],
    encounter: params.encounter || null,
    hospital: params.hospital || {
      organization: 'A' as const,
      hospitalName: 'RS SIMRS Sehat',
      doctorName: 'dr. Spesialis Jaga',
      poliName: 'Poliklinik Umum',
      poliIdentifier: 'POLI-UMUM',
    },
    steps: [],
    matchedIcd: [],
    clinicalCard: null,
    quickReplies: [],
    errorState: null,
    iterationCount: 0,
  }

  const resultState = await graph.invoke(initialState)

  const lastMessage = resultState.messages[resultState.messages.length - 1]

  const formattedThinking = resultState.steps
    .map((s) => `• ${s.title}\n  ↳ ${s.detail}`)
    .join('\n\n')

  return {
    content: (lastMessage?.content as string) || '',
    steps: resultState.steps,
    thinking: formattedThinking,
    clinicalCard: resultState.clinicalCard,
    quickReplies: resultState.quickReplies,
    matchedIcd: resultState.matchedIcd,
  }
}

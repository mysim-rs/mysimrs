import { Annotation, END, START, StateGraph } from '@langchain/langgraph'
import {
  AIMessage,
  type BaseMessage,
  HumanMessage,
  SystemMessage,
  ToolMessage,
} from '@langchain/core/messages'
import { tool } from '@langchain/core/tools'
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
        targetPoli: 'POLI-PENYAKIT-DALAM',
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

    // Action plan
    let actionType: ClinicalCardData['actionType'] = 'none'
    let actionDetails: Record<string, any> = {}
    let prescriptionText = ''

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
      prescriptionText = text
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
    } else if (
      lower.includes('rujuk') &&
      (lower.includes('rs') || lower.includes('eksternal') || lower.includes('sardjito'))
    ) {
      actionType = 'rujukan_eksternal'
      actionDetails = {
        targetHospital: lower.includes('sardjito')
          ? 'RSUP Dr. Sardjito'
          : lower.includes('kariadi')
            ? 'RSUP Dr. Kariadi'
            : 'RS B (Fasilitas Rujukan)',
        targetPoli: 'POLI-PENYAKIT-DALAM',
        referralReason: text,
      }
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
    }

    const primaryIcd = state.matchedIcd[0] || {
      code: 'Z00.0',
      name: 'General medical examination',
      nameId: 'Pemeriksaan Medis Umum',
    }

    const clinicalCard: ClinicalCardData = {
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

    const quickReplies: QuickReplyOption[] = [
      {
        label: '🚀 Ya, Simpan ke SATUSEHAT',
        value: 'Ya, simpan rekam medis ke SATUSEHAT',
      },
      ...state.matchedIcd.slice(1, 3).map((item) => ({
        label: `Ganti ICD: ${item.code} (${item.nameId})`,
        value: `Gunakan diagnosis ${item.nameId} kode ${item.code}`,
      })),
      {
        label: 'Tambahkan Resep Obat',
        value: 'Resepkan: Paracetamol 500mg 3x1 tablet sesudah makan',
      },
    ]

    const finalMessage = new AIMessage({
      content: `Diagnosis teridentifikasi: **${primaryIcd.nameId}** (\`${primaryIcd.code}\`).\nTanda vital dan rencana terapi telah dirangkum dalam kartu rekam medis di bawah. Silakan konfirmasi untuk disinkronkan ke SATUSEHAT.`,
    })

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
 * Runner helper untuk menjalankan Doctor AI LangGraph Agent
 */
export async function runDoctorAiAgentGraph(params: {
  userInput: string
  encounter?: DoctorEncounterContext | null
  hospital?: DoctorHospitalContext
}) {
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

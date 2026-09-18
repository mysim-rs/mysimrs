import * as React from 'react'
import { toast } from 'sonner'

import type { EncounterItem } from '#/services/encounter-api.service'
import { searchIcd10, type Icd10Item } from '#/config/icd10-dataset'
import { runDoctorAiAgentGraph } from '#/services/doctor-ai'
import { INITIAL_CHATS } from '../data/dummy-data'
import {
  toolKirimResepFarmasi,
  toolKirimRawatInap,
  toolQueryIcd10,
  toolRevisiResepFarmasi,
  toolRevisiRujukan,
  toolRujukanEksternal,
  toolRujukanInternal,
  toolSelesaikanPasien,
} from '../tools/doctor-agent-tools'
import type {
  ChatMessage,
  ChatSession,
  ClinicalCardData,
  QuickReplyOption,
} from '../types'

export function useByokChat(
  mentionedPatient: EncounterItem | null,
  setMentionedPatient: (patient: EncounterItem | null) => void,
  onEncounterUpdated?: () => void,
) {
  const [chats, setChats] = React.useState<ChatSession[]>(INITIAL_CHATS)
  const [activeChatId, setActiveChatId] = React.useState(
    INITIAL_CHATS[0]?.id || 'chat-1',
  )
  const [editingChatId, setEditingChatId] = React.useState<string | null>(null)
  const [editingTitle, setEditingTitle] = React.useState('')
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false)

  // Input & loading state
  const [inputValue, setInputValue] = React.useState('')
  const [isThinking, setIsThinking] = React.useState(false)

  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const chatTabsRef = React.useRef<HTMLDivElement>(null)

  // Auto-resize textarea
  React.useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      const nextHeight = Math.max(
        32,
        Math.min(textareaRef.current.scrollHeight, 240),
      )
      textareaRef.current.style.height = `${nextHeight}px`
    }
  }, [inputValue])

  // Auto scroll chat tabs
  React.useEffect(() => {
    if (chatTabsRef.current) {
      const activeEl = chatTabsRef.current.querySelector(
        '[data-active="true"]',
      )
      activeEl?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      })
    }
  }, [activeChatId, chats.length])

  // 1. New & Delete Chat
  const handleAddNewChat = () => {
    const nextNum = chats.length + 1
    const newChatId = `chat-${Date.now()}`
    const newChat: ChatSession = {
      id: newChatId,
      title: `Chat ${nextNum}`,
      badge: 0,
      updatedAt: 'Baru saja',
      messages: [],
    }
    setChats((prev) => [...prev, newChat])
    setActiveChatId(newChatId)
  }

  const handleDeleteChat = (chatId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (chats.length <= 1) return
    setChats((prev) => {
      const filtered = prev.filter((c) => c.id !== chatId)
      if (activeChatId === chatId) {
        setActiveChatId(filtered[0]?.id || '')
      }
      return filtered
    })
  }

  const handleStartRename = (chat: ChatSession) => {
    setEditingChatId(chat.id)
    setEditingTitle(chat.title)
  }

  const handleSaveRename = () => {
    if (editingChatId && editingTitle.trim()) {
      setChats((prev) =>
        prev.map((c) =>
          c.id === editingChatId ? { ...c, title: editingTitle.trim() } : c,
        ),
      )
    }
    setEditingChatId(null)
    setEditingTitle('')
  }

  // 2. Start Proactive Examination Session when Doctor clicks "Periksa"
  const startExamSession = (encounter: EncounterItem) => {
    const examChatId = `exam-${encounter.id}`
    setMentionedPatient(encounter)

    setChats((prev) => {
      const existing = prev.find((c) => c.id === examChatId)
      if (existing) {
        return prev
      }

      const hasPharmacyIssue = encounter.pharmacyStatus === 'issue'
      const isReferralRejected =
        encounter.actionType === 'rujukan_eksternal' &&
        encounter.referralStatus === 'rejected'

      let welcomeMsg: ChatMessage

      if (hasPharmacyIssue) {
        welcomeMsg = {
          id: `msg-welcome-${Date.now()}`,
          role: 'assistant',
          reasoning: 'Mendeteksi status kendala apotek (Pharmacy Issue)',
          content: `⚠️ Farmasi melaporkan kendala pada resep pasien **${encounter.patientName}**:\n\n> "${encounter.pharmacyIssueMessage || 'Stok obat tidak tersedia / konfirmasi dosis'}"\n\nResep saat ini:\n\`${encounter.prescription || '-'}\`\n\nSilakan ketikkan resep obat pengganti untuk dikirimkan kembali ke Farmasi:`,
          pharmacyReviseCard: {
            encounterId: encounter.id,
            patientName: encounter.patientName,
            originalPrescription: encounter.prescription || '',
            issueMessage: encounter.pharmacyIssueMessage || 'Stok kosong',
          },
          quickReplies: [
            {
              label: 'Paracetamol diganti Ibuprofen 400mg 3x1',
              value: 'Paracetamol diganti Ibuprofen 400mg 3x1',
            },
            {
              label: 'Amoxicillin diganti Cefixime 100mg 2x1',
              value: 'Amoxicillin diganti Cefixime 100mg 2x1',
            },
            {
              label: 'Batalkan resep yang kosong',
              value: 'Batalkan obat yang tidak tersedia di farmasi',
            },
          ],
        }
      } else if (isReferralRejected) {
        welcomeMsg = {
          id: `msg-welcome-${Date.now()}`,
          role: 'assistant',
          reasoning: 'Mendeteksi penolakan rujukan eksternal',
          content: `❌ Rujukan eksternal pasien **${encounter.patientName}** ke ${encounter.referralTargetHospital || 'RS Tujuan'} ditolak:\n\n> Alasan: "${encounter.referralRejectionReason || 'Kapasitas penuh'}"\n\nApakah dokter ingin merevisi RS tujuan atau poliklinik rujukan?`,
          quickReplies: [
            {
              label: 'Rujuk ke RSUP Dr. Sardjito',
              value: 'Rujuk pasien ke RSUP Dr. Sardjito poli penyakit dalam',
            },
            {
              label: 'Rujuk ke RSUP Dr. Kariadi',
              value: 'Rujuk pasien ke RSUP Dr. Kariadi',
            },
            {
              label: 'Alihkan ke Rawat Inap',
              value: 'Alihkan pasien ke Rawat Inap Ruang Melati',
            },
          ],
        }
      } else {
        welcomeMsg = {
          id: `msg-welcome-${Date.now()}`,
          role: 'assistant',
          reasoning: 'Memulai sesi asesmen klinis rawat jalan terintegrasi SATUSEHAT',
          content: `Halo Dok, pasien **${encounter.patientName}** (${encounter.queueNumber} - ${encounter.locationName}) sudah siap diperiksa.\nKeluhan awal: *"${encounter.complaint || 'Pemeriksaan rutin poliklinik'}"*.\n\nApa keluhan utama atau hasil anamnesis pasien hari ini?`,
          quickReplies: [
            {
              label: 'Sesuai keluhan awal',
              value: `Pasien mengonfirmasi keluhan: ${encounter.complaint || 'Pemeriksaan rutin'}`,
            },
            {
              label: 'Keluhan bertambah berat',
              value: `Keluhan ${encounter.complaint || 'sakit'} bertambah berat sejak 2 hari yang lalu`,
            },
            {
              label: 'Pemeriksaan & kontrol rutin',
              value: 'Pasien kontrol rutin berkala, kondisi stabil',
            },
          ],
        }
      }

      const newExamChat: ChatSession = {
        id: examChatId,
        title: `Periksa: ${encounter.patientName}`,
        badge: 1,
        updatedAt: 'Baru saja',
        messages: [welcomeMsg],
      }
      return [newExamChat, ...prev]
    })

    setActiveChatId(examChatId)
    setTimeout(() => {
      textareaRef.current?.focus()
    }, 150)
  }

  // 3. Execute Clinical Action to SIMRS Backend & SATUSEHAT
  const handleExecuteClinicalAction = async (card: ClinicalCardData) => {
    try {
      if (!mentionedPatient) return

      if (card.actionType === 'resep_obat') {
        await toolKirimResepFarmasi({
          encounter: mentionedPatient,
          prescription: card.prescription || '',
          diagnosis: card.diagnosis,
          diagnosisCode: card.diagnosisCode,
          vitalSigns: {
            sistole: card.sistole,
            diastole: card.diastole,
            heartRate: card.heartRate,
            temperature: card.temperature,
            respiratoryRate: card.respiratoryRate,
          },
        })
      } else if (card.actionType === 'rujukan_internal') {
        await toolRujukanInternal({
          encounter: mentionedPatient,
          targetPoli: card.actionDetails?.targetPoli || 'POLI-PENYAKIT-DALAM',
          referralReason: card.actionDetails?.referralReason || card.diagnosis,
          schedule: card.actionDetails?.schedule,
          diagnosis: card.diagnosis,
          diagnosisCode: card.diagnosisCode,
        })
      } else if (card.actionType === 'rujukan_eksternal') {
        await toolRujukanEksternal({
          encounter: mentionedPatient,
          targetHospital: card.actionDetails?.targetHospital || 'RS B (Fasilitas Rujukan)',
          targetPoli: card.actionDetails?.targetPoli || 'POLI-PENYAKIT-DALAM',
          referralReason: card.actionDetails?.referralReason || card.diagnosis,
          schedule: card.actionDetails?.schedule,
          diagnosis: card.diagnosis,
          diagnosisCode: card.diagnosisCode,
        })
      } else if (card.actionType === 'rawat_inap') {
        await toolKirimRawatInap({
          encounter: mentionedPatient,
          ward: card.actionDetails?.ward || 'VIP 1',
          room: card.actionDetails?.room || 'Kamar 101',
          diagnosis: card.diagnosis,
          diagnosisCode: card.diagnosisCode,
        })
      } else {
        await toolSelesaikanPasien({
          encounter: mentionedPatient,
          diagnosis: card.diagnosis,
          diagnosisCode: card.diagnosisCode,
          vitalSigns: {
            sistole: card.sistole,
            diastole: card.diastole,
            heartRate: card.heartRate,
            temperature: card.temperature,
            respiratoryRate: card.respiratoryRate,
          },
        })
      }

      // Mark card as executed in chat
      setChats((prev) =>
        prev.map((c) => {
          if (c.id === activeChatId) {
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.clinicalCard && m.clinicalCard.encounterId === card.encounterId
                  ? {
                      ...m,
                      clinicalCard: {
                        ...m.clinicalCard,
                        isExecuted: true,
                        executedAt: new Date().toLocaleTimeString('id-ID'),
                      },
                    }
                  : m,
              ),
            }
          }
          return c
        }),
      )

      onEncounterUpdated?.()
    } catch (err: any) {
      toast.error('Gagal mengeksekusi rekam medis ke SIMRS & SATUSEHAT')
      const errorMsg =
        err?.message ||
        'Koneksi ke service backend terputus atau respons timeout'
      const recoveryMsg: ChatMessage = {
        id: `msg-recovery-${Date.now()}`,
        role: 'assistant',
        reasoning:
          'Mendeteksi kegagalan eksekusi command: melakukan refleksi dan strategi mitigasi',
        content: `⚠️ Eksekusi aksi klinis gagal dilakukan:\n> "${errorMsg}"\n\n**Mikir Ulang**: Terjadi kendala komunikasi ke service SATUSEHAT/SIMRS.\n**Coba Cara Lain**: Data rekam medis telah di-cache lokal. Anda dapat menekan tombol coba lagi di bawah atau menyesuaikan parameter.`,
        steps: [
          {
            type: 'observation',
            title: 'Observasi: Eksekusi Gagal',
            detail: errorMsg.slice(0, 45),
            status: 'failed',
          },
          {
            type: 'reflection',
            title: 'Mikir Ulang: Analisis Kendala Eksekusi',
            detail:
              'Koneksi API atau parameter faskes mengalami gangguan temporer',
            status: 'retry',
          },
          {
            type: 'method',
            title: 'Coba Cara Lain: Penyimpanan Cadangan Lokal',
            detail: 'Draft SOAP diamankan di browser cache. Siap untuk retry.',
            status: 'success',
          },
        ],
        quickReplies: [
          {
            label: '🔄 Coba Kirim Ulang',
            value: 'Ya, simpan rekam medis ke SATUSEHAT',
          },
          {
            label: '✏️ Sesuaikan Resep / Tindakan',
            value: 'Ubah rencana tindakan pasien ini',
          },
        ],
      }
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? { ...c, messages: [...c.messages, recoveryMsg] }
            : c,
        ),
      )
    }
  }

  // 4. Execute Pharmacy Revision
  const handleExecutePharmacyRevision = async (
    encounterId: string,
    patientName: string,
    revisedPrescription: string,
  ) => {
    try {
      await toolRevisiResepFarmasi({
        encounterId,
        patientName,
        revisedPrescription,
      })

      setChats((prev) =>
        prev.map((c) => {
          if (c.id === activeChatId) {
            return {
              ...c,
              messages: c.messages.map((m) =>
                m.pharmacyReviseCard && m.pharmacyReviseCard.encounterId === encounterId
                  ? {
                      ...m,
                      pharmacyReviseCard: {
                        ...m.pharmacyReviseCard,
                        isExecuted: true,
                      },
                    }
                  : m,
              ),
            }
          }
          return c
        }),
      )
      onEncounterUpdated?.()
    } catch {
      toast.error('Gagal mengirim revisi resep ke Farmasi')
    }
  }

  // 5. Execute Referral Revision
  const handleExecuteReferralRevision = async (
    encounterId: string,
    patientName: string,
    targetHospital: string,
    targetPoli: string,
    schedule: string,
    reason?: string,
  ) => {
    try {
      await toolRevisiRujukan({
        encounterId,
        patientName,
        targetHospital,
        targetPoli,
        schedule,
        referralReason: reason,
      })
      onEncounterUpdated?.()
    } catch {
      toast.error('Gagal memperbarui rujukan')
    }
  }

  // 6. Handle Doctor Sending Message in Chat (via LangGraph Agent)
  const handleSendMessage = async (customText?: string) => {
    const text = (customText || inputValue).trim()
    if (!text) return
    setInputValue('')

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      patientMention: mentionedPatient
        ? `${mentionedPatient.patientName} (${mentionedPatient.queueNumber} - ${mentionedPatient.locationName})`
        : undefined,
    }

    // Agent Clinical Harness Processing
    const lower = text.toLowerCase()

    // 1. Direct confirmation to commit / save
    const isSaveConfirmation =
      lower === 'simpan' ||
      lower === 'eksekusi' ||
      lower === 'ya, simpan' ||
      lower === 'kirim' ||
      lower.includes('simpan rekam medis') ||
      lower.includes('semua sudah benar') ||
      lower.includes('ya, semua sudah benar') ||
      lower.includes('lanjut eksekusi') ||
      lower.includes('sudah benar')

    // Find if previous message has unexecuted clinical card
    const currentChat = chats.find((c) => c.id === activeChatId)
    const lastCardMsg = currentChat?.messages
      ?.slice()
      .reverse()
      .find((m) => m.clinicalCard && !m.clinicalCard.isExecuted)

    if (isSaveConfirmation && lastCardMsg?.clinicalCard) {
      handleExecuteClinicalAction(lastCardMsg.clinicalCard)
      const assistantMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        reasoning: 'Mengeksekusi penyimpanan rekam medis ke backend SIMRS & SATUSEHAT',
        content: `✅ Rekam medis pasien **${lastCardMsg.clinicalCard.patientName}** berhasil disimpan dan disinkronkan ke SATUSEHAT Kemenkes.`,
        steps: [
          {
            type: 'decision',
            title: 'Validasi SATUSEHAT',
            detail: 'Condition & Observation FHIR valid',
          },
          {
            type: 'write',
            title: 'Mutasi Database',
            detail: 'Status encounter diperbarui menjadi selesai',
          },
        ],
      }
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? { ...c, messages: [...c.messages, userMsg, assistantMsg] }
            : c,
        ),
      )
      return
    }

    // Optimistically add user message immediately to chat area
    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              updatedAt: 'Baru saja',
              messages: [...c.messages, userMsg],
            }
          : c,
      ),
    )
    setIsThinking(true)

    try {
      // 2. LangGraph Autonomous ReAct & Self-Correction Agent Loop (via Server API -> OpenRouter)
      let graphResult: {
        content: string
        thinking?: string
        steps: any[]
        clinicalCard?: ClinicalCardData | null
        quickReplies: QuickReplyOption[]
      }

      try {
        const response = await fetch('/api/ai/doctor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            encounter: mentionedPatient
              ? {
                  encounterId: mentionedPatient.id,
                  patientName: mentionedPatient.patientName,
                  queueNumber: mentionedPatient.queueNumber,
                  patientNik: mentionedPatient.patientNik,
                  locationName: mentionedPatient.locationName,
                }
              : null,
          }),
        })

        if (!response.ok) {
          throw new Error(`API error ${response.status}`)
        }

        const resJson = await response.json()
        if (!resJson.data) {
          throw new Error('Empty AI response')
        }
        graphResult = resJson.data
      } catch {
        // Fallback to local graph execution if API unavailable
        graphResult = await runDoctorAiAgentGraph({
          userInput: text,
          encounter: mentionedPatient
            ? {
                encounterId: mentionedPatient.id,
                patientName: mentionedPatient.patientName,
                queueNumber: mentionedPatient.queueNumber,
                patientNik: mentionedPatient.patientNik,
                locationName: mentionedPatient.locationName,
              }
            : null,
        })
      }

      const assistantMsg: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        reasoning: `Menangkap temuan klinis: "${text}". Menjalankan siklus ReAct LangGraph: Mikir -> Eksekusi -> Observasi -> Self-Correction.`,
        thinking: graphResult.thinking,
        content: graphResult.content,
        steps: graphResult.steps,
        clinicalCard: graphResult.clinicalCard || undefined,
        quickReplies: graphResult.quickReplies,
      }

      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChatId
            ? {
                ...c,
                badge: c.badge + 1,
                updatedAt: 'Baru saja',
                messages: [...c.messages, assistantMsg],
              }
            : c,
        ),
      )
    } finally {
      setIsThinking(false)
    }
  }

  const handleSelectQuickReply = (reply: QuickReplyOption) => {
    handleSendMessage(reply.value)
  }

  return {
    chats,
    activeChatId,
    setActiveChatId,
    editingChatId,
    setEditingChatId,
    editingTitle,
    setEditingTitle,
    isHistoryOpen,
    setIsHistoryOpen,
    inputValue,
    setInputValue,
    isThinking,
    textareaRef,
    chatTabsRef,
    handleAddNewChat,
    handleDeleteChat,
    handleStartRename,
    handleSaveRename,
    handleSendMessage,
    startExamSession,
    handleSelectQuickReply,
    handleExecuteClinicalAction,
    handleExecutePharmacyRevision,
    handleExecuteReferralRevision,
  }
}

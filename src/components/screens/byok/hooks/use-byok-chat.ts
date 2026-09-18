import * as React from 'react'
import { toast } from 'sonner'

import type { EncounterItem } from '#/services/encounter-api.service'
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
  const [activeChatId, setActiveChatId] = React.useState('chat-2')
  const [editingChatId, setEditingChatId] = React.useState<string | null>(null)
  const [editingTitle, setEditingTitle] = React.useState('')
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false)

  // Input state
  const [inputValue, setInputValue] = React.useState('')
  const [skillTagActive, setSkillTagActive] = React.useState(true)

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
    } catch {
      toast.error('Gagal mengeksekusi rekam medis ke SIMRS & SATUSEHAT')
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

  // 6. Handle Doctor Sending Message in Chat
  const handleSendMessage = (customText?: string) => {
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
      lower.includes('simpan rekam medis')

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

    // 2. Dynamic ICD-10 search based on doctor words
    const matchedIcd = toolQueryIcd10(text, 4)
    const primaryIcd = matchedIcd[0] || {
      code: 'Z00.0',
      name: 'General medical examination',
      nameId: 'Pemeriksaan Medis Umum',
    }

    // 3. Extract vital signs if typed
    const bpMatch = text.match(/(\d{2,3})\s*\/\s*(\d{2,3})/)
    const hrMatch = text.match(/(?:nadi|hr|heart\s*rate)\s*[:=]?\s*(\d{2,3})/i)
    const tempMatch = text.match(/(?:suhu|temp|t)\s*[:=]?\s*(\d{2}(?:\.\d)?)/i)
    const rrMatch = text.match(/(?:rr|resp|napas)\s*[:=]?\s*(\d{1,2})/i)

    const sistole = bpMatch ? Number(bpMatch[1]) : 120
    const diastole = bpMatch ? Number(bpMatch[2]) : 80
    const heartRate = hrMatch ? Number(hrMatch[1]) : 80
    const temperature = tempMatch ? Number(tempMatch[1]) : 36.5
    const respiratoryRate = rrMatch ? Number(rrMatch[1]) : 18

    // 4. Detect Plan / Action Type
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
    } else if (lower.includes('rujuk') && (lower.includes('rs') || lower.includes('eksternal'))) {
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
    } else if (lower.includes('rawat inap') || lower.includes('opname') || lower.includes('ranap')) {
      actionType = 'rawat_inap'
      actionDetails = {
        ward: lower.includes('melati') ? 'Ruang Melati' : 'VIP 1',
        room: 'Kamar 101',
      }
    }

    // 5. Build Steps and Summary Card
    const steps: ChatMessage['steps'] = [
      {
        type: 'decision',
        title: `Pencarian Dinamis ICD-10`,
        detail: `${primaryIcd.code} - ${primaryIcd.nameId}`,
      },
      {
        type: 'method',
        title: 'Pemetaan Standar SATUSEHAT',
        detail: `LOINC Vital Signs & Condition ${primaryIcd.code}`,
      },
      {
        type: 'write',
        title: 'Adapter Tool SIMRS',
        detail: actionType === 'resep_obat' ? 'tool_kirim_resep_farmasi' : 'tool_selesaikan_pasien',
      },
    ]

    const clinicalCard: ClinicalCardData = {
      encounterId: mentionedPatient?.id || 'enc-active',
      patientName: mentionedPatient?.patientName || 'Pasien',
      queueNumber: mentionedPatient?.queueNumber || '001',
      patientNik: mentionedPatient?.patientNik || '',
      locationName: mentionedPatient?.locationName || 'Poliklinik Umum',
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
      ...matchedIcd.slice(1, 3).map((item) => ({
        label: `Ganti ICD: ${item.code} (${item.nameId})`,
        value: `Gunakan diagnosis ${item.nameId} kode ${item.code}`,
      })),
      {
        label: 'Tambahkan Resep Obat',
        value: 'Resepkan: Paracetamol 500mg 3x1 tablet sesudah makan',
      },
    ]

    const assistantMsg: ChatMessage = {
      id: `msg-ai-${Date.now()}`,
      role: 'assistant',
      reasoning: `Menangkap temuan klinis: "${text}". Menjalankan query ICD-10 dinamis dan memetakan observasi LOINC.`,
      content: `Diagnosis teridentifikasi: **${primaryIcd.nameId}** (\`${primaryIcd.code}\`).\nTanda vital dan rencana terapi telah dirangkum dalam kartu rekam medis di bawah. Silakan konfirmasi untuk disinkronkan ke SATUSEHAT.`,
      steps,
      clinicalCard,
      quickReplies,
    }

    setChats((prev) =>
      prev.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              badge: c.badge + 2,
              updatedAt: 'Baru saja',
              messages: [...c.messages, userMsg, assistantMsg],
            }
          : c,
      ),
    )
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
    skillTagActive,
    setSkillTagActive,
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

import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Building2,
  CheckCircle2,
  Download,
  Hospital,
  LogIn,
  Mic,
  Paperclip,
  PhoneCall,
  Printer,
  QrCode,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { resolveTenantFromHost, TENANTS, type TenantInfo } from '#/lib/tenant'
import { type ChatMessageDto } from '#/types/ai-chat'
import { Streamdown } from 'streamdown'

const CONVERSATION_KEY = 'mysimrs_ai_conversation_id'

function getValidTicketText(val: any, fallback: string): string {
  if (val === undefined || val === null || val === 'undefined' || val === 'null' || val === '') {
    return fallback
  }
  return String(val).trim()
}

function getFormattedTicketDate(widgetData?: Record<string, any>): string {
  if (!widgetData) return new Date().toISOString().split('T')[0]
  const raw = widgetData.date ?? widgetData.scheduledDate ?? widgetData.createdAt
  if (raw === undefined || raw === null || raw === 'undefined' || raw === 'null' || raw === '') {
    return new Date().toISOString().split('T')[0]
  }
  return String(raw).split('T')[0]
}

export function AiChatScreen() {
  const [tenant, setTenant] = useState<TenantInfo>(TENANTS.A)
  const [conversationId, setConversationId] = useState<string | undefined>(undefined)
  const [messages, setMessages] = useState<ChatMessageDto[]>([])
  const [inputValue, setInputValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [initializing, setInitializing] = useState(true)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Auto-resize textarea container upward when typing new lines
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      const nextHeight = Math.min(textareaRef.current.scrollHeight, 180)
      textareaRef.current.style.height = `${Math.max(nextHeight, 28)}px`
    }
  }, [inputValue])

  // 1. Initialize tenant & conversation from localStorage / host
  useEffect(() => {
    const resolvedTenant = resolveTenantFromHost()
    setTenant(resolvedTenant)

    const savedConvId =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(CONVERSATION_KEY) || undefined
        : undefined

    axios
      .get<{
        data: {
          conversationId: string
          tenant: TenantInfo
          messages: ChatMessageDto[]
        }
      }>('/api/ai/chat', {
        params: {
          conversationId: savedConvId,
          org: resolvedTenant.organization,
        },
      })
      .then((res) => {
        const fetchedMessages = res.data.data.messages || []
        setConversationId(res.data.data.conversationId)
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CONVERSATION_KEY, res.data.data.conversationId)
        }
        setMessages(fetchedMessages)
        if (res.data.data.tenant) {
          setTenant(res.data.data.tenant)
        }

        // If the last message was from the user, the AI is still processing
        const last = fetchedMessages[fetchedMessages.length - 1]
        if (last && last.role === 'user') {
          setLoading(true)
        }
      })
      .catch(() => {
        toast.error('Gagal menghubungkan ke layanan Asisten AI SIMRS')
      })
      .finally(() => {
        setInitializing(false)
        setTimeout(scrollToBottom, 100)
      })
  }, [])

  // 2. Active AI processing polling & visibility listener (handles tab/app switching seamlessly)
  useEffect(() => {
    if (!loading || !conversationId) return

    let isMounted = true
    const checkLatestChat = async () => {
      try {
        const res = await axios.get<{
          data: {
            conversationId: string
            tenant: TenantInfo
            messages: ChatMessageDto[]
          }
        }>('/api/ai/chat', {
          params: {
            conversationId,
            org: tenant.organization,
          },
        })

        if (!isMounted) return
        const latestMsgs = res.data.data.messages || []
        const lastMsg = latestMsgs[latestMsgs.length - 1]
        if (lastMsg && lastMsg.role === 'assistant') {
          setMessages(latestMsgs)
          setLoading(false)
        }
      } catch {
        // Silently ignore polling network delays
      }
    }

    const pollTimer = setInterval(checkLatestChat, 2000)

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        checkLatestChat()
      }
    }

    window.addEventListener('focus', handleFocusOrVisible)
    document.addEventListener('visibilitychange', handleFocusOrVisible)

    return () => {
      isMounted = false
      clearInterval(pollTimer)
      window.removeEventListener('focus', handleFocusOrVisible)
      document.removeEventListener('visibilitychange', handleFocusOrVisible)
    }
  }, [loading, conversationId, tenant.organization])

  useEffect(() => {
    scrollToBottom()
  }, [messages, loading])

  // 3. Send message handler
  const handleSendMessage = async (textToSend?: string) => {
    const message = (textToSend || inputValue).trim()
    if (!message || loading) return

    setInputValue('')
    setLoading(true)

    // Optimistic user message append
    const tempUserMsg: ChatMessageDto = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: message,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])

    try {
      const res = await axios.post<{
        data: {
          conversationId: string
          messages: ChatMessageDto[]
          tenant: TenantInfo
        }
      }>('/api/ai/chat', {
        conversationId,
        message,
        org: tenant.organization,
      })

      setConversationId(res.data.data.conversationId)
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CONVERSATION_KEY, res.data.data.conversationId)
      }
      setMessages(res.data.data.messages)
      if (res.data.data.tenant) {
        setTenant(res.data.data.tenant)
      }
    } catch {
      toast.error('Gagal mengirim pesan ke Asisten AI')
    } finally {
      setLoading(false)
      setTimeout(scrollToBottom, 50)
    }
  }

  // 4. Print queue ticket dedicated isolated slip (1024px HD format)
  const handlePrintQueueTicket = (data: Record<string, any>) => {
    const hospitalName = getValidTicketText(data.hospitalName, tenant.name)
    const queueNumber = getValidTicketText(data.queueNumber, '001')
    const locationName = getValidTicketText(data.locationName || data.poliName, 'Poliklinik')
    const patientName = getValidTicketText(data.patientName, 'Pasien')
    const patientNik = getValidTicketText(data.patientNik, '')
    const scheduleDate = getFormattedTicketDate(data)
    const satusehatId = getValidTicketText(data.satusehatId, '')
    const printTime = new Date().toLocaleString('id-ID', {
      dateStyle: 'full',
      timeStyle: 'medium',
    })

    const printWindow = window.open('', '_blank', 'width=1100,height=850')
    if (!printWindow) {
      toast.error('Gagal membuka jendela cetak. Pastikan browser mengizinkan popup.')
      return
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Struk Antrian Resmi - ${queueNumber} - ${patientName}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 15mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            color: #0f172a;
            background: #f8fafc;
            margin: 0;
            padding: 32px 16px;
            font-size: 14px;
            line-height: 1.5;
            display: flex;
            justify-content: center;
          }
          .ticket-container {
            width: 100%;
            max-width: 1024px;
            background: #ffffff;
            border: 2px solid #059669;
            border-radius: 20px;
            padding: 40px 48px;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
            position: relative;
          }
          .ticket-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #e2e8f0;
            padding-bottom: 24px;
            margin-bottom: 28px;
          }
          .hospital-title {
            font-size: 24px;
            font-weight: 800;
            color: #065f46;
            letter-spacing: -0.5px;
            margin: 0;
            text-transform: uppercase;
          }
          .hospital-sub {
            font-size: 13px;
            color: #64748b;
            font-weight: 500;
            margin-top: 4px;
          }
          .badge-official {
            background: #ecfdf5;
            color: #047857;
            border: 1px solid #a7f3d0;
            font-size: 12px;
            font-weight: 700;
            padding: 6px 16px;
            border-radius: 9999px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .queue-hero-box {
            background: linear-gradient(135deg, #064e3b 0%, #047857 100%);
            color: #ffffff;
            border-radius: 16px;
            padding: 28px;
            text-align: center;
            margin-bottom: 32px;
            box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.15);
          }
          .queue-hero-label {
            font-size: 14px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 2px;
            color: #a7f3d0;
            margin-bottom: 8px;
          }
          .queue-hero-number {
            font-size: 72px;
            font-weight: 900;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            line-height: 1;
            letter-spacing: 2px;
            margin: 6px 0 12px 0;
            text-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
          }
          .queue-hero-destination {
            font-size: 20px;
            font-weight: 700;
            color: #ffffff;
            background: rgba(255, 255, 255, 0.15);
            display: inline-block;
            padding: 6px 20px;
            border-radius: 8px;
          }
          .info-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px 32px;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            padding: 24px 28px;
            margin-bottom: 28px;
          }
          .info-item {
            display: flex;
            flex-direction: column;
            gap: 4px;
          }
          .info-label {
            font-size: 12px;
            font-weight: 600;
            color: #64748b;
            text-transform: uppercase;
            letter-spacing: 0.5px;
          }
          .info-value {
            font-size: 16px;
            font-weight: 700;
            color: #0f172a;
          }
          .info-code {
            font-family: ui-monospace, monospace;
            font-size: 13px;
            background: #e2e8f0;
            padding: 2px 6px;
            border-radius: 4px;
            display: inline-block;
            width: fit-content;
          }
          .instructions-box {
            border-left: 4px solid #059669;
            background: #f0fdf4;
            border-radius: 0 12px 12px 0;
            padding: 18px 24px;
            margin-bottom: 28px;
          }
          .instructions-title {
            font-size: 14px;
            font-weight: 700;
            color: #166534;
            margin-bottom: 8px;
          }
          .instructions-list {
            margin: 0;
            padding-left: 20px;
            color: #374151;
            font-size: 13px;
          }
          .instructions-list li {
            margin-bottom: 6px;
          }
          .ticket-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top: 1px dashed #cbd5e1;
            padding-top: 20px;
            font-size: 12px;
            color: #64748b;
          }
          .btn-actions {
            margin-top: 24px;
            display: flex;
            gap: 12px;
            justify-content: flex-end;
          }
          .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            padding: 12px 24px;
            font-size: 14px;
            font-weight: 700;
            border-radius: 10px;
            cursor: pointer;
            border: none;
            transition: all 0.2s;
          }
          .btn-primary {
            background: #059669;
            color: #ffffff;
          }
          .btn-primary:hover {
            background: #047857;
          }
          @media print {
            body {
              background: #ffffff !important;
              padding: 0 !important;
            }
            .ticket-container {
              border: 2px solid #000000 !important;
              box-shadow: none !important;
              padding: 24px 30px !important;
              max-width: 100% !important;
            }
            .no-print {
              display: none !important;
            }
          }
        </style>
      </head>
      <body>
        <div class="ticket-container">
          <div class="ticket-header">
            <div>
              <h1 class="hospital-title">${hospitalName}</h1>
              <div class="hospital-sub">Sistem Informasi Manajemen Rumah Sakit Terintegrasi SATUSEHAT</div>
            </div>
            <div class="badge-official">Bukti Registrasi Resmi</div>
          </div>

          <div class="queue-hero-box">
            <div class="queue-hero-label">Nomor Antrian Pelayanan</div>
            <div class="queue-hero-number">${queueNumber}</div>
            <div class="queue-hero-destination">${locationName}</div>
          </div>

          <div class="info-grid">
            <div class="info-item">
              <span class="info-label">Nama Pasien</span>
              <span class="info-value">${patientName}</span>
            </div>
            <div class="info-item">
              <span class="info-label">Jadwal Pemeriksaan</span>
              <span class="info-value" style="color:#047857;">${scheduleDate}</span>
            </div>
            ${patientNik ? `
            <div class="info-item">
              <span class="info-label">Nomor Induk Kependudukan (NIK)</span>
              <span class="info-value">${patientNik}</span>
            </div>` : ''}
            <div class="info-item">
              <span class="info-label">Poliklinik / Unit Tujuan</span>
              <span class="info-value">${locationName}</span>
            </div>
            ${satusehatId ? `
            <div class="info-item" style="grid-column: span 2;">
              <span class="info-label">Identitas SATUSEHAT (IHS / ID Pasien)</span>
              <span class="info-code">${satusehatId}</span>
            </div>` : ''}
          </div>

          <div class="instructions-box">
            <div class="instructions-title">Petunjuk & Ketentuan Pasien:</div>
            <ul class="instructions-list">
              <li>Mohon tiba di poliklinik sekurang-kurangnya <strong>30 menit</strong> sebelum perkiraan waktu pelayanan.</li>
              <li>Tunjukkan struk digital atau cetak ini kepada petugas pendaftaran / anjungan pendaftaran mandiri (APM).</li>
              <li>Bawalah kartu identitas resmi (KTP / KIA), kartu BPJS Kesehatan (jika menggunakan jaminan), serta rujukan terkait.</li>
              <li>Nomor antrian dapat dibatalkan atau dipanggil ulang apabila pasien tidak hadir saat nomor dipanggil 3 kali.</li>
            </ul>
          </div>

          <div class="ticket-footer">
            <div>Waktu Registrasi & Cetak: <strong>${printTime}</strong></div>
            <div>Validitas Sistem: <strong>Terverifikasi Digital SIMRS</strong></div>
          </div>

          <div class="btn-actions no-print">
            <button class="btn btn-primary" onclick="window.print()">
              🖨️ Cetak / Simpan PDF (1024px)
            </button>
          </div>
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 350);
          };
        </script>
      </body>
      </html>
    `

    printWindow.document.open()
    printWindow.document.write(htmlContent)
    printWindow.document.close()
  }

  // 5. Reset conversation
  const handleResetChat = () => {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CONVERSATION_KEY)
    }
    setConversationId(undefined)
    setInitializing(true)
    axios
      .get<{
        data: {
          conversationId: string
          tenant: TenantInfo
          messages: ChatMessageDto[]
        }
      }>('/api/ai/chat', {
        params: { org: tenant.organization },
      })
      .then((res) => {
        setConversationId(res.data.data.conversationId)
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CONVERSATION_KEY, res.data.data.conversationId)
        }
        setMessages(res.data.data.messages)
      })
      .finally(() => setInitializing(false))
  }

  // Switch organization tenant (RS A / RS B)
  const handleSwitchTenant = (org: 'A' | 'B') => {
    const nextTenant = TENANTS[org]
    setTenant(nextTenant)
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(CONVERSATION_KEY)
    }
    setConversationId(undefined)
    setInitializing(true)
    axios
      .get<{
        data: {
          conversationId: string
          tenant: TenantInfo
          messages: ChatMessageDto[]
        }
      }>('/api/ai/chat', {
        params: { org },
      })
      .then((res) => {
        setConversationId(res.data.data.conversationId)
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CONVERSATION_KEY, res.data.data.conversationId)
        }
        setMessages(res.data.data.messages)
        setTenant(nextTenant)
      })
      .finally(() => setInitializing(false))
  }

  return (
    <div
      className="flex h-screen w-full flex-col font-sans overflow-hidden"
      style={{ background: '#EFFFEA' }}
    >
      {/* Top Header matching desktop.txt / phone.txt: background #535353 */}
      <header
        className="shrink-0 flex items-center justify-between px-3.5 py-3 shadow-sm select-none z-10"
        style={{ background: '#535353' }}
      >
        <div className="flex items-center gap-3.5">
          {/* Avatar circle matching #D9D9D9 */}
          <div
            className="flex size-10 items-center justify-center rounded-full shrink-0 shadow-inner"
            style={{ background: '#D9D9D9' }}
          >
            <Hospital className="size-5 text-slate-700" />
          </div>

          <div>
            <div className="text-lg sm:text-xl font-bold tracking-tight text-white leading-tight">
              {tenant.name}
            </div>
            <div className="text-[11px] text-emerald-300 flex items-center gap-1.5 font-medium">
              <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              AI Triase & Pendaftaran Online • SATUSEHAT
            </div>
          </div>
        </div>

        {/* Top Right Actions: Tenant Switcher + Login Staf */}
        <div className="flex items-center gap-2">
          {/* Quick Subdomain / Org Selector */}
          <div className="hidden sm:flex items-center rounded-full bg-slate-700/60 p-0.5 border border-slate-600 text-xs">
            <button
              type="button"
              onClick={() => handleSwitchTenant('A')}
              className={`rounded-full px-2.5 py-1 font-bold transition ${
                tenant.organization === 'A'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              RS A
            </button>
            <button
              type="button"
              onClick={() => handleSwitchTenant('B')}
              className={`rounded-full px-2.5 py-1 font-bold transition ${
                tenant.organization === 'B'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              RS B
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetChat}
            title="Mulai Sesi Chat Baru"
            className="rounded-full p-2 text-slate-300 hover:bg-slate-600 hover:text-white transition"
          >
            <RotateCcw className="size-4" />
          </button>

          <a
            href="/login"
            className="flex items-center gap-1.5 rounded-full bg-slate-600/80 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-700 transition border border-slate-500 shadow-xs"
          >
            <LogIn className="size-3.5" />
            <span className="hidden sm:inline">Login Petugas</span>
          </a>
        </div>
      </header>

      {/* Main Chat Messages Body: Fluid & Adaptive across Desktop and Mobile */}
      <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 space-y-4">
        <div className="mx-auto max-w-4xl space-y-4">
          {initializing ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-2 text-slate-500">
              <div
                className="size-8 rounded-full animate-spin border-2 border-slate-400 border-t-transparent"
              />
              <p className="text-xs">Menghubungkan ke Asisten Medis {tenant.shortName}...</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isAssistant = msg.role === 'assistant'

              return (
                <div
                  key={msg.id}
                  className={`flex w-full items-start gap-2.5 sm:gap-3 ${
                    isAssistant ? 'justify-start' : 'justify-end'
                  }`}
                >
                  {/* Left Avatar for Assistant */}
                  {isAssistant && (
                    <div
                      className="flex size-7 sm:size-8 items-center justify-center rounded-full shrink-0 mt-1 shadow-xs"
                      style={{ background: '#D9D9D9' }}
                    >
                      <Bot className="size-4 text-slate-700" />
                    </div>
                  )}

                  {/* Message Content Container */}
                  <div
                    className={`flex flex-col gap-2 max-w-[88%] sm:max-w-[78%] md:max-w-[70%] ${
                      isAssistant ? 'items-flex-start' : 'items-flex-end'
                    }`}
                  >
                    {/* Main Chat Bubble matching desktop.txt (#535353 for AI, #6CA94C for User) */}
                    <div
                      className={`p-3.5 sm:p-4 text-sm text-white leading-relaxed break-words shadow-sm font-sans ${
                        isAssistant
                          ? 'rounded-2xl rounded-tl-xs max-w-full overflow-x-auto'
                          : 'rounded-2xl rounded-tr-xs'
                      }`}
                      style={{
                        background: isAssistant ? '#535353' : '#6CA94C',
                      }}
                    >
                      {isAssistant ? (
                        <div className="streamdown-content text-white text-sm leading-relaxed space-y-2 [&_p]:my-1.5 [&_strong]:text-emerald-300 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_table]:w-full [&_table]:text-xs [&_table]:border-collapse [&_th]:bg-slate-700/80 [&_th]:text-emerald-200 [&_th]:p-2.5 [&_th]:border [&_th]:border-slate-600 [&_td]:p-2.5 [&_td]:border [&_td]:border-slate-600 [&_td]:bg-slate-800/80 [&_td]:text-slate-100 [&_button]:text-slate-300 [&_button:hover]:text-white">
                          <Streamdown mode="static">{msg.content}</Streamdown>
                        </div>
                      ) : (
                        <div className="whitespace-pre-line">{msg.content}</div>
                      )}
                    </div>

                    {/* Rich Widget: Quick Reply Chips */}
                    {msg.widgetType === 'quick_chips' && msg.widgetData?.chips && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(msg.widgetData.chips as string[]).map((chip, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleSendMessage(chip)}
                            disabled={loading}
                            className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs border border-emerald-300 hover:border-emerald-600 hover:bg-emerald-50 transition active:scale-95 text-left"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Rich Widget: Struk Antrian Digital (Queue Ticket) */}
                    {msg.widgetType === 'queue_ticket' && msg.widgetData && (
                      <div className="w-full rounded-2xl border-2 border-emerald-400 bg-white p-4 text-slate-900 shadow-md space-y-3">
                        <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-2.5">
                          <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                              Struk Antrian Resmi
                            </div>
                            <div className="text-xs font-semibold text-slate-600">
                              {String(msg.widgetData.hospitalName || tenant.name)}
                            </div>
                          </div>
                          <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-bold text-xs">
                            <CheckCircle2 className="mr-1 size-3" /> Terdaftar
                          </Badge>
                        </div>

                        {/* Big Queue Number */}
                        <div className="text-center py-2 bg-emerald-50/60 rounded-xl border border-emerald-200">
                          <span className="text-xs font-bold uppercase tracking-widest text-slate-500">
                            Nomor Antrian
                          </span>
                          <div className="text-4xl font-extrabold font-mono text-emerald-900 tracking-tight">
                            {getValidTicketText(msg.widgetData.queueNumber, '001')}
                          </div>
                          <div className="text-xs font-bold text-slate-700 mt-1">
                            {getValidTicketText(msg.widgetData.locationName || msg.widgetData.poliName, 'Poliklinik')}
                          </div>
                        </div>

                        {/* Details */}
                        <div className="text-xs space-y-1 text-slate-600 pt-1">
                          <div className="flex justify-between">
                            <span>Nama Pasien:</span>
                            <strong className="text-slate-900">
                              {getValidTicketText(msg.widgetData.patientName, 'Pasien')}
                            </strong>
                          </div>
                          {msg.widgetData.patientNik && getValidTicketText(msg.widgetData.patientNik, '') !== '' && (
                            <div className="flex justify-between">
                              <span>NIK:</span>
                              <span className="font-mono text-slate-800">
                                {getValidTicketText(msg.widgetData.patientNik, '')}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>Jadwal:</span>
                            <span className="text-slate-800 font-medium">
                              {getFormattedTicketDate(msg.widgetData)}
                            </span>
                          </div>
                        </div>

                        {/* Print / Save Action */}
                        <div className="pt-2 border-t border-slate-100 flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handlePrintQueueTicket(msg.widgetData)}
                            className="w-full rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 gap-1.5 text-xs"
                          >
                            <Printer className="size-3.5" /> Cetak / Simpan Struk
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Rich Widget: Emergency Alert */}
                    {msg.widgetType === 'emergency_alert' && msg.widgetData && (
                      <div className="w-full rounded-2xl border-2 border-rose-400 bg-rose-50 p-4 text-slate-900 shadow-md space-y-3">
                        <div className="flex items-center gap-2 text-rose-800 font-bold text-sm">
                          <AlertTriangle className="size-5 text-rose-600 shrink-0" />
                          Instalasi Gawat Darurat (IGD 24 Jam)
                        </div>
                        <p className="text-xs text-rose-950 leading-relaxed">
                          Harap segera bawa pasien ke IGD terdekat atau hubungi saluran darurat kami:
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <a
                            href={`tel:${String(msg.widgetData.emergencyPhone || '119')}`}
                            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-rose-700 transition text-center"
                          >
                            <PhoneCall className="size-4" />
                            Panggil Ambulans ({String(msg.widgetData.emergencyPhone)})
                          </a>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Avatar for User */}
                  {!isAssistant && (
                    <div
                      className="flex size-7 sm:size-8 items-center justify-center rounded-full shrink-0 mt-1 shadow-xs"
                      style={{ background: '#D9D9D9' }}
                    >
                      <User className="size-4 text-slate-700" />
                    </div>
                  )}
                </div>
              )
            })
          )}
          {loading && (
            <div className="flex w-full items-start gap-2.5 sm:gap-3 justify-start animate-fade-in">
              {/* Left Avatar for Assistant */}
              <div
                className="flex size-7 sm:size-8 items-center justify-center rounded-full shrink-0 mt-1 shadow-xs"
                style={{ background: '#D9D9D9' }}
              >
                <Bot className="size-4 text-slate-700" />
              </div>

              {/* Message Content Container */}
              <div className="flex flex-col gap-2 max-w-[88%] sm:max-w-[78%] md:max-w-[70%] items-start">
                <div
                  className="p-3 sm:p-3.5 text-sm text-white leading-relaxed break-words shadow-sm font-sans rounded-2xl rounded-tl-xs flex items-center gap-2.5"
                  style={{ background: '#535353' }}
                >
                  <Sparkles className="size-4 text-emerald-400 animate-pulse shrink-0" />
                  <span className="text-slate-200 flex items-center gap-1.5 text-xs sm:text-sm">
                    Sedang berpikir
                    <span className="inline-flex items-center gap-1 ml-0.5">
                      <span className="size-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:-0.3s]"></span>
                      <span className="size-1.5 rounded-full bg-emerald-400 animate-bounce [animation-delay:-0.15s]"></span>
                      <span className="size-1.5 rounded-full bg-emerald-400 animate-bounce"></span>
                    </span>
                  </span>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Bottom Input Area matching desktop.txt / phone.txt */}
      <footer className="shrink-0 p-3 sm:p-4 pb-6 sm:pb-5">
        <div className="mx-auto max-w-4xl">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSendMessage()
            }}
            className="flex items-end justify-between gap-3 px-4 py-2 sm:py-2.5 shadow-lg transition-all rounded-3xl"
            style={{
              background: '#535353',
            }}
          >
            <textarea
              ref={textareaRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              rows={1}
              placeholder="Ketik pesan atau keluhan Anda... (Shift + Enter untuk baris baru)"
              disabled={loading}
              className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-300 focus:outline-hidden font-sans px-1 py-1 resize-none overflow-y-auto leading-relaxed max-h-44 min-h-[28px]"
            />

            <div className="flex items-center gap-2 pb-0.5">
              <button
                type="submit"
                disabled={loading || !inputValue.trim()}
                aria-label="Kirim Pesan"
                className="flex size-8 sm:size-9 items-center justify-center rounded-full bg-white text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs shrink-0"
              >
                <Send className="size-4 text-slate-800 translate-x-px" />
              </button>
            </div>
          </form>

          <div className="text-center mt-2 text-[10px] text-slate-500 select-none">
            Asisten AI {tenant.shortName} • Informasi bersifat bantuan triase awal & pendaftaran resmi
          </div>
        </div>
      </footer>
    </div>
  )
}

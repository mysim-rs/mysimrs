import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { toast } from 'sonner'

import { resolveTenantFromHost, TENANTS, type TenantInfo } from '#/lib/tenant'
import { type ChatMessageDto } from '#/types/ai-chat'
import { CONVERSATION_KEY } from '../utils/ticket-utils'
import { printQueueTicketSlip } from '../utils/print-ticket'

export function useAiChat() {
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

  // 4. Print queue ticket
  const handlePrintQueueTicket = (data: Record<string, any>) => {
    printQueueTicketSlip(data, tenant.name)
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

  // 6. Switch organization tenant (RS A / RS B)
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

  return {
    tenant,
    conversationId,
    messages,
    inputValue,
    setInputValue,
    loading,
    initializing,
    messagesEndRef,
    textareaRef,
    scrollToBottom,
    handleSendMessage,
    handlePrintQueueTicket,
    handleResetChat,
    handleSwitchTenant,
  }
}

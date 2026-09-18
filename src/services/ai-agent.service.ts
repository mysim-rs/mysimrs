import { and, eq } from 'drizzle-orm'
import { AIMessage, type BaseMessage, HumanMessage } from '@langchain/core/messages'

import { type SatusehatOrganization } from '#/config/account-seed'
import { db } from '#/db'
import { chatConversations, chatMessages } from '#/db/schema'
import { TENANTS, type TenantInfo } from '#/lib/tenant'
import { type ChatMessageDto, type ConversationState } from '#/types/ai-chat'
import { buildSimrsAgentGraph } from './ai-agent-graph'

export type { ChatMessageDto, ConversationState }

// 1. Get or Create conversation record
export async function getOrCreateConversation(
  conversationId: string | undefined,
  organization: SatusehatOrganization,
) {
  if (conversationId) {
    const [existing] = await db
      .select()
      .from(chatConversations)
      .where(
        and(
          eq(chatConversations.id, conversationId),
          eq(chatConversations.satusehatOrganization, organization),
        ),
      )

    if (existing) {
      return existing
    }
  }

  const [created] = await db
    .insert(chatConversations)
    .values({
      satusehatOrganization: organization,
      state: { step: 'greeting' },
    })
    .returning()

  // Add initial welcome assistant message
  const tenant = TENANTS[organization]
  await db.insert(chatMessages).values({
    conversationId: created.id,
    role: 'assistant',
    content: `Selamat datang di Layanan Asisten Medis Virtual ${tenant.name}.\n\nSaya siap membantu Anda melakukan pendaftaran pemeriksaan dokter, cek jadwal poliklinik, informasi kamar rawat inap, atau panduan darurat medis. Ada yang bisa saya bantu hari ini?`,
    widgetType: 'quick_chips',
    widgetData: {
      chips: [
        'Daftar Berobat / Booking Antrian',
        'Cek Jadwal Dokter & Poliklinik',
        'Informasi Kamar Rawat Inap',
        'Darurat Medis / IGD',
      ],
    },
  })

  return created
}

// 2. Fetch all messages in a conversation
export async function getConversationMessages(conversationId: string): Promise<ChatMessageDto[]> {
  const list = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(chatMessages.createdAt)

  return list.map((m) => ({
    id: m.id,
    role: m.role as 'user' | 'assistant' | 'system',
    content: m.content,
    widgetType: m.widgetType as ChatMessageDto['widgetType'],
    widgetData: m.widgetData,
    createdAt: m.createdAt.toISOString(),
  }))
}

// 3. Process incoming user message through LangGraph Agent StateGraph
export async function processAiMessage(
  conversationId: string,
  organization: SatusehatOrganization,
  userMessage: string,
): Promise<{ messages: ChatMessageDto[]; state: ConversationState }> {
  // 1. Save user message to database
  await db.insert(chatMessages).values({
    conversationId,
    role: 'user',
    content: userMessage.trim(),
  })

  // 2. Fetch all history messages for LangGraph context
  const existingHistory = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(chatMessages.createdAt)

  const langChainMessages: BaseMessage[] = existingHistory.map((m) => {
    if (m.role === 'user') {
      return new HumanMessage(m.content)
    }
    return new AIMessage(m.content)
  })

  // 3. Widget collector from LangGraph tools
  let emittedWidget: { type: ChatMessageDto['widgetType']; data: Record<string, any> } | null = null

  // 4. Compile and invoke LangGraph Agent
  const graphApp = buildSimrsAgentGraph(organization, (widget) => {
    emittedWidget = widget
  })

  const graphResult = await graphApp.invoke(
    {
      messages: langChainMessages,
      organization,
      conversationId,
      activeWidget: null,
    },
    { recursionLimit: 8 },
  )

  // 5. Extract latest assistant response from graph
  const lastMsg = graphResult.messages[graphResult.messages.length - 1]
  const assistantResponse = lastMsg?.content ? lastMsg.content.toString() : 'Permintaan Anda telah kami proses.'

  // 6. Save assistant message with widget to database
  await db.insert(chatMessages).values({
    conversationId,
    role: 'assistant',
    content: assistantResponse,
    widgetType: emittedWidget ? (emittedWidget as any).type : null,
    widgetData: emittedWidget ? (emittedWidget as any).data : null,
  })

  // 7. Fetch updated messages list and return
  const updatedMessages = await getConversationMessages(conversationId)
  const [conv] = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, conversationId))

  const state: ConversationState = (conv?.state as ConversationState) || {}

  return {
    messages: updatedMessages,
    state,
  }
}

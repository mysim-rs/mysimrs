import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'

import { resolveTenantFromHost } from '#/lib/tenant'
import {
  getConversationMessages,
  getOrCreateConversation,
  processAiMessage,
} from '#/services/ai-agent.service'

const chatPostSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().min(1),
  org: z.enum(['A', 'B']).optional(),
})

export const Route = createFileRoute('/api/ai/chat')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url)
          const hostHeader = request.headers.get('x-forwarded-host') || request.headers.get('host')
          const tenant = resolveTenantFromHost(hostHeader || url.hostname, url.searchParams)
          const org = (url.searchParams.get('org')?.toUpperCase() as 'A' | 'B') || tenant.organization

          const conversationIdParam = url.searchParams.get('conversationId') || undefined
          const conversation = await getOrCreateConversation(conversationIdParam, org)
          const messages = await getConversationMessages(conversation.id)

          return json({
            data: {
              conversationId: conversation.id,
              organization: conversation.satusehatOrganization,
              tenant,
              messages,
            },
          })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to load conversation' },
            { status: 500 },
          )
        }
      },
      POST: async ({ request }) => {
        try {
          const url = new URL(request.url)
          const hostHeader = request.headers.get('x-forwarded-host') || request.headers.get('host')
          const tenant = resolveTenantFromHost(hostHeader || url.hostname, url.searchParams)

          const body = await request.json()
          const parsed = chatPostSchema.safeParse(body)

          if (!parsed.success) {
            return json(
              { error: 'Invalid chat payload', details: parsed.error.format() },
              { status: 400 },
            )
          }

          const org = parsed.data.org || tenant.organization
          const conversation = await getOrCreateConversation(parsed.data.conversationId, org)

          const result = await processAiMessage(
            conversation.id,
            org,
            parsed.data.message,
          )

          return json({
            data: {
              conversationId: conversation.id,
              organization: org,
              tenant,
              messages: result.messages,
              state: result.state,
            },
          })
        } catch (error) {
          return json(
            { error: error instanceof Error ? error.message : 'Failed to process AI chat message' },
            { status: 500 },
          )
        }
      },
    },
  },
})

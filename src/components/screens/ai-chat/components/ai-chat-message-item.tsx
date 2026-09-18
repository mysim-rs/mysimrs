import { Bot, User } from 'lucide-react'
import { Streamdown } from 'streamdown'

import {
  Message,
  MessageAvatar,
  MessageContainer,
  MessageContent,
} from '#/components/ui/message'
import { type ChatMessageDto } from '#/types/ai-chat'
import { QuickChipsWidget, QueueTicketWidget, EmergencyAlertWidget } from './ai-chat-widgets'

interface AiChatMessageItemProps {
  message: ChatMessageDto
  defaultHospitalName: string
  loading: boolean
  onSendMessage: (chip: string) => void
  onPrintTicket: (data: Record<string, any>) => void
}

export function AiChatMessageItem({
  message,
  defaultHospitalName,
  loading,
  onSendMessage,
  onPrintTicket,
}: AiChatMessageItemProps) {
  const isAssistant = message.role === 'assistant'
  const fromType = isAssistant ? 'assistant' : 'user'

  return (
    <Message from={fromType}>
      {/* Left Avatar for Assistant */}
      {isAssistant && (
        <MessageAvatar
          style={{ background: '#D9D9D9' }}
          fallback={<Bot className="size-4 text-slate-700" />}
        />
      )}

      {/* Message Content Container */}
      <MessageContainer from={fromType}>
        {/* Main Chat Bubble (#535353 for AI, #6CA94C for User) */}
        <MessageContent
          from={fromType}
          style={{
            background: isAssistant ? '#535353' : '#6CA94C',
          }}
        >
          {isAssistant ? (
            <div className="streamdown-content text-white text-sm leading-relaxed space-y-2 [&_p]:my-1.5 [&_strong]:text-emerald-300 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_table]:w-full [&_table]:text-xs [&_table]:border-collapse [&_th]:bg-slate-700/80 [&_th]:text-emerald-200 [&_th]:p-2.5 [&_th]:border [&_th]:border-slate-600 [&_td]:p-2.5 [&_td]:border [&_td]:border-slate-600 [&_td]:bg-slate-800/80 [&_td]:text-slate-100 [&_button]:text-slate-300 [&_button:hover]:text-white">
              <Streamdown mode="static">{message.content}</Streamdown>
            </div>
          ) : (
            <div className="whitespace-pre-line">{message.content}</div>
          )}
        </MessageContent>

        {/* Rich Widget: Quick Reply Chips */}
        {message.widgetType === 'quick_chips' && message.widgetData?.chips && (
          <QuickChipsWidget
            chips={message.widgetData.chips as string[]}
            onSelectChip={onSendMessage}
            disabled={loading}
          />
        )}

        {/* Rich Widget: Struk Antrian Digital (Queue Ticket) */}
        {message.widgetType === 'queue_ticket' && message.widgetData && (
          <QueueTicketWidget
            widgetData={message.widgetData}
            defaultHospitalName={defaultHospitalName}
            onPrintTicket={onPrintTicket}
          />
        )}

        {/* Rich Widget: Emergency Alert */}
        {message.widgetType === 'emergency_alert' && message.widgetData && (
          <EmergencyAlertWidget widgetData={message.widgetData} />
        )}
      </MessageContainer>

      {/* Right Avatar for User */}
      {!isAssistant && (
        <MessageAvatar
          style={{ background: '#D9D9D9' }}
          fallback={<User className="size-4 text-slate-700" />}
        />
      )}
    </Message>
  )
}

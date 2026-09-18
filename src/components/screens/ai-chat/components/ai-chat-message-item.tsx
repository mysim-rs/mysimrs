import { Bot, User } from 'lucide-react'
import { Streamdown } from 'streamdown'

import {
  Message,
  MessageAvatar,
  MessageContainer,
  MessageContent,
} from '#/components/ui/message'
import { type ChatMessageDto } from '#/types/ai-chat'
import {
  EmergencyAlertWidget,
  QueueTicketWidget,
  QuickChipsWidget,
} from './ai-chat-widgets'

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
          className="bg-primary/10 text-primary border border-primary/20"
          fallback={<Bot className="size-4 text-primary" />}
        />
      )}

      {/* Message Content Container */}
      <MessageContainer from={fromType}>
        {/* Main Chat Bubble */}
        <MessageContent from={fromType}>
          {isAssistant ? (
            <div className="streamdown-content text-foreground text-sm leading-relaxed space-y-2 [&_p]:my-1.5 [&_strong]:text-primary [&_strong]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_table]:w-full [&_table]:text-xs [&_table]:border-collapse [&_th]:bg-muted/70 [&_th]:text-foreground [&_th]:font-semibold [&_th]:p-2.5 [&_th]:border [&_th]:border-border [&_td]:p-2.5 [&_td]:border [&_td]:border-border/60 [&_td]:text-foreground">
              <Streamdown mode="static">{message.content}</Streamdown>
            </div>
          ) : (
            <div className="whitespace-pre-line text-primary-foreground text-sm leading-relaxed font-normal">
              {message.content}
            </div>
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
          className="bg-muted text-muted-foreground border border-border"
          fallback={<User className="size-4 text-muted-foreground" />}
        />
      )}
    </Message>
  )
}

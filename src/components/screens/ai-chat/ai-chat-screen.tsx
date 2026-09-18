import { Bot, Sparkles } from 'lucide-react'

import {
  Message,
  MessageAvatar,
  MessageContainer,
  MessageContent,
} from '#/components/ui/message'
import { useAiChat } from './hooks/use-ai-chat'
import { AiChatHeader } from './components/ai-chat-header'
import { AiChatMessageItem } from './components/ai-chat-message-item'
import { AiChatInputFooter } from './components/ai-chat-input-footer'

export function AiChatScreen() {
  const {
    tenant,
    messages,
    inputValue,
    setInputValue,
    loading,
    initializing,
    messagesEndRef,
    textareaRef,
    handleSendMessage,
    handlePrintQueueTicket,
    handleResetChat,
    handleSwitchTenant,
  } = useAiChat()

  return (
    <div className="flex h-screen w-full flex-col font-sans overflow-hidden bg-background text-foreground relative">
      {/* Top Header */}
      <AiChatHeader
        tenant={tenant}
        onSwitchTenant={handleSwitchTenant}
        onResetChat={handleResetChat}
      />

      {/* Main Chat Messages Body */}
      <main className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 space-y-4">
        <div className="mx-auto max-w-4xl space-y-4">
          {initializing ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
              <div className="size-8 rounded-full animate-spin border-2 border-primary border-t-transparent" />
              <p className="text-xs">
                Menghubungkan ke Asisten Medis {tenant.shortName}...
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <AiChatMessageItem
                key={msg.id}
                message={msg}
                defaultHospitalName={tenant.name}
                loading={loading}
                onSendMessage={handleSendMessage}
                onPrintTicket={handlePrintQueueTicket}
              />
            ))
          )}

          {/* Assistant Thinking / Reasoning Indicator */}
          {loading && (
            <Message from="assistant" className="animate-fade-in">
              <MessageAvatar
                className="bg-primary/10 text-primary border border-primary/20"
                fallback={<Bot className="size-4 text-primary" />}
              />

              <MessageContainer from="assistant">
                <MessageContent
                  from="assistant"
                  className="flex items-center gap-2.5 bg-card text-foreground border border-border/70"
                >
                  <Sparkles className="size-4 text-primary animate-pulse shrink-0" />
                  <span className="text-muted-foreground flex items-center gap-1.5 text-xs sm:text-sm">
                    Sedang berpikir
                    <span className="inline-flex items-center gap-1 ml-0.5">
                      <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.3s]"></span>
                      <span className="size-1.5 rounded-full bg-primary animate-bounce [animation-delay:-0.15s]"></span>
                      <span className="size-1.5 rounded-full bg-primary animate-bounce"></span>
                    </span>
                  </span>
                </MessageContent>
              </MessageContainer>
            </Message>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Bottom Input Footer */}
      <AiChatInputFooter
        inputValue={inputValue}
        setInputValue={setInputValue}
        loading={loading}
        textareaRef={textareaRef}
        onSendMessage={handleSendMessage}
        shortHospitalName={tenant.shortName}
      />
    </div>
  )
}

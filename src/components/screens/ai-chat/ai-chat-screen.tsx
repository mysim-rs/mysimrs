import { Bot, Sparkles } from 'lucide-react'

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
    <div
      className="flex h-screen w-full flex-col font-sans overflow-hidden"
      style={{ background: '#EFFFEA' }}
    >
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
            <div className="flex min-h-64 flex-col items-center justify-center gap-2 text-slate-500">
              <div className="size-8 rounded-full animate-spin border-2 border-slate-400 border-t-transparent" />
              <p className="text-xs">Menghubungkan ke Asisten Medis {tenant.shortName}...</p>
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
            <div className="flex w-full items-start gap-2.5 sm:gap-3 justify-start animate-fade-in">
              <div
                className="flex size-7 sm:size-8 items-center justify-center rounded-full shrink-0 mt-1 shadow-xs"
                style={{ background: '#D9D9D9' }}
              >
                <Bot className="size-4 text-slate-700" />
              </div>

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

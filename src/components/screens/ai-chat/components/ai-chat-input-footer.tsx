import React from 'react'
import { Send, ShieldCheck } from 'lucide-react'

interface AiChatInputFooterProps {
  inputValue: string
  setInputValue: (val: string) => void
  loading: boolean
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  onSendMessage: () => void
  shortHospitalName: string
}

export function AiChatInputFooter({
  inputValue,
  setInputValue,
  loading,
  textareaRef,
  onSendMessage,
  shortHospitalName,
}: AiChatInputFooterProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSendMessage()
  }

  return (
    <footer className="shrink-0 p-3 sm:p-4 pb-6 sm:pb-5">
      <div className="mx-auto max-w-4xl">
        <form
          onSubmit={handleSubmit}
          className="flex items-end justify-between gap-3 px-4 py-2 sm:py-2.5 bg-card/95 backdrop-blur-md border border-border/80 shadow-md transition-all rounded-2xl focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20"
        >
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                onSendMessage()
              }
            }}
            rows={1}
            placeholder="Ketik pesan atau keluhan Anda... (Shift + Enter untuk baris baru)"
            disabled={loading}
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-hidden font-sans px-1 py-1 resize-none overflow-y-auto leading-relaxed max-h-44 min-h-[32px]"
          />

          <div className="flex items-center gap-2 pb-0.5">
            <button
              type="submit"
              disabled={loading || !inputValue.trim()}
              aria-label="Kirim Pesan"
              className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs shrink-0 cursor-pointer active:scale-95"
            >
              <Send className="size-4 translate-x-px" />
            </button>
          </div>
        </form>

        <div className="text-center mt-2.5 text-[11px] text-muted-foreground select-none flex items-center justify-center gap-1.5">
          <ShieldCheck className="size-3.5 text-primary" />
          <span>
            Asisten AI {shortHospitalName} • Informasi bersifat triase awal & pendaftaran resmi SATUSEHAT
          </span>
        </div>
      </div>
    </footer>
  )
}

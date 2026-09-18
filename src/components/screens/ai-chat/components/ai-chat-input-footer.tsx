import React from 'react'
import { Send } from 'lucide-react'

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
                onSendMessage()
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
              className="flex size-8 sm:size-9 items-center justify-center rounded-full bg-white text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs shrink-0 cursor-pointer"
            >
              <Send className="size-4 text-slate-800 translate-x-px" />
            </button>
          </div>
        </form>

        <div className="text-center mt-2 text-[10px] text-slate-500 select-none">
          Asisten AI {shortHospitalName} • Informasi bersifat bantuan triase awal & pendaftaran resmi
        </div>
      </div>
    </footer>
  )
}

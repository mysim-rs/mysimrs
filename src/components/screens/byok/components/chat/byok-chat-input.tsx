import * as React from 'react'
import { ArrowUp, Mic, Plus, Sparkles, User, X } from 'lucide-react'

import type { EncounterItem } from '#/services/encounter-api.service'

interface ByokChatInputProps {
  inputValue: string
  setInputValue: (val: string) => void
  onSendMessage: () => void
  skillTagActive: boolean
  setSkillTagActive: (active: boolean) => void
  mentionedPatient: EncounterItem | null
  setMentionedPatient: (patient: EncounterItem | null) => void
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
}

export function ByokChatInput({
  inputValue,
  setInputValue,
  onSendMessage,
  skillTagActive,
  setSkillTagActive,
  mentionedPatient,
  setMentionedPatient,
  textareaRef,
}: ByokChatInputProps) {
  return (
    <div className="p-3 bg-muted/20 border-t border-border/80">
      <div className="rounded-2xl border border-border/80 bg-card p-3 flex flex-col gap-2.5 shadow-md transition-all focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20">
        {/* Top Mention / Skill Pill Tag */}
        {mentionedPatient ? (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 border border-primary/20 text-primary text-xs w-fit font-medium animate-in fade-in zoom-in-95 duration-150">
            <User className="size-3 text-primary" />
            <span className="font-semibold">
              @{mentionedPatient.patientName}
            </span>
            <span className="text-[11px] text-muted-foreground">
              ({mentionedPatient.queueNumber} - {mentionedPatient.locationName})
            </span>
            <button
              type="button"
              onClick={() => setMentionedPatient(null)}
              className="ml-0.5 hover:text-destructive transition cursor-pointer"
              title="Hapus mention pasien"
            >
              <X className="size-3" />
            </button>
          </div>
        ) : skillTagActive ? (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-primary/10 border border-primary/20 text-primary text-xs w-fit font-medium">
            <Sparkles className="size-3" />
            <span>scientific-critical-thinking</span>
            <button
              type="button"
              onClick={() => setSkillTagActive(false)}
              className="ml-0.5 hover:text-primary/70 transition cursor-pointer"
            >
              <X className="size-3" />
            </button>
          </div>
        ) : null}

        {/* Textarea */}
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
          placeholder="Tanya asisten AI SIMRS... (@ untuk file, + data / compute)"
          rows={1}
          className="w-full bg-transparent text-foreground placeholder:text-muted-foreground/70 text-sm focus:outline-none resize-none leading-relaxed font-sans overflow-y-auto"
        />

        {/* Bottom Controls Bar */}
        <div className="flex items-center justify-between pt-1 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="relative p-1.5 rounded-full bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground flex items-center justify-center transition cursor-pointer"
              title="Tambah lampiran / berkas"
            >
              <Plus className="size-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              title="Input suara"
              className="p-1.5 rounded-full hover:bg-muted text-muted-foreground hover:text-foreground transition cursor-pointer"
            >
              <Mic className="size-4" />
            </button>
            <button
              type="button"
              title="Kirim pesan"
              onClick={onSendMessage}
              className="size-7 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground flex items-center justify-center transition shadow-xs cursor-pointer"
            >
              <ArrowUp className="size-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

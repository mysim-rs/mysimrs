import * as React from 'react'
import { Clock, History, MessageSquare, Plus, Search, Trash2 } from 'lucide-react'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '#/components/ui/dialog'
import { ScrollArea } from '#/components/ui/scroll-area'
import type { ChatSession } from '../types'

interface ByokHistoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  chats: ChatSession[]
  activeChatId: string
  onSelectChat: (id: string) => void
  onDeleteChat: (id: string, e: React.MouseEvent) => void
  onAddNewChat: () => void
}

export function ByokHistoryDialog({
  open,
  onOpenChange,
  chats,
  activeChatId,
  onSelectChat,
  onDeleteChat,
  onAddNewChat,
}: ByokHistoryDialogProps) {
  const [historySearchQuery, setHistorySearchQuery] = React.useState('')

  const filteredHistoryChats = chats.filter((c) =>
    c.title.toLowerCase().includes(historySearchQuery.toLowerCase()),
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border border-border text-foreground max-w-lg shadow-2xl p-0 overflow-hidden rounded-2xl">
        <DialogHeader className="p-4 border-b border-border/80 bg-muted/30">
          <div className="flex items-center justify-between pr-6">
            <div className="flex items-center gap-2">
              <History className="size-4 text-primary" />
              <DialogTitle className="text-sm font-semibold text-foreground">
                Riwayat Percakapan (Chat History)
              </DialogTitle>
            </div>
            <Badge
              variant="outline"
              className="text-[10px] border-border text-muted-foreground font-mono"
            >
              {chats.length} Percakapan
            </Badge>
          </div>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            Pilih percakapan sebelumnya untuk melanjutkan atau tinjau catatan
            riset.
          </DialogDescription>
        </DialogHeader>

        <div className="p-3 border-b border-border/80 bg-muted/20">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Cari sesi chat..."
              value={historySearchQuery}
              onChange={(e) => setHistorySearchQuery(e.target.value)}
              className="w-full bg-card border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/20"
            />
          </div>
        </div>

        <ScrollArea className="max-h-80 p-2">
          <div className="space-y-1">
            {filteredHistoryChats.map((chat) => {
              const lastMessage = chat.messages[chat.messages.length - 1]
              const previewText =
                lastMessage?.content ||
                (lastMessage?.bulletPoints &&
                  lastMessage.bulletPoints[0]?.text) ||
                'Percakapan kosong'

              return (
                <div
                  key={chat.id}
                  onClick={() => {
                    onSelectChat(chat.id)
                    onOpenChange(false)
                  }}
                  className={`group p-2.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    activeChatId === chat.id
                      ? 'bg-primary/10 border-primary/40 text-foreground shadow-xs'
                      : 'bg-card/50 border-border/60 text-muted-foreground hover:bg-muted/40 hover:border-border hover:text-foreground'
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="size-3.5 text-primary shrink-0" />
                      <span className="font-semibold text-xs text-foreground truncate">
                        {chat.title}
                      </span>
                      {activeChatId === chat.id && (
                        <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.2 rounded-md font-medium border border-primary/30">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {previewText}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground/80 pt-0.5 font-mono">
                      <Clock className="size-3" />
                      <span>{chat.updatedAt}</span>
                      <span>•</span>
                      <span>{chat.messages.length} pesan</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition shrink-0 pt-1">
                    {chats.length > 1 && (
                      <button
                        type="button"
                        title="Hapus riwayat chat"
                        onClick={(e) => onDeleteChat(chat.id, e)}
                        className="p-1 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition"
                      >
                        <Trash2 className="size-3" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </ScrollArea>

        <div className="p-3 bg-muted/40 border-t border-border/80 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={onAddNewChat}
            className="h-8 border-border bg-card hover:bg-muted text-foreground text-xs gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>+ Buat Sesi Chat Baru</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-muted-foreground hover:text-foreground text-xs"
          >
            Tutup
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import * as React from 'react'
import {
  Download,
  History,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'

import type { ChatSession } from '../../types'

interface ByokChatHeaderProps {
  chats: ChatSession[]
  activeChatId: string
  setActiveChatId: (id: string) => void
  editingChatId: string | null
  setEditingChatId: (id: string | null) => void
  editingTitle: string
  setEditingTitle: (title: string) => void
  onSaveRename: () => void
  onStartRename: (chat: ChatSession) => void
  onAddNewChat: () => void
  onDeleteChat: (id: string, e: React.MouseEvent) => void
  onOpenHistory: () => void
  chatTabsRef: React.RefObject<HTMLDivElement | null>
}

export function ByokChatHeader({
  chats,
  activeChatId,
  setActiveChatId,
  editingChatId,
  setEditingChatId,
  editingTitle,
  setEditingTitle,
  onSaveRename,
  onStartRename,
  onAddNewChat,
  onDeleteChat,
  onOpenHistory,
  chatTabsRef,
}: ByokChatHeaderProps) {
  const activeChat = chats.find((c) => c.id === activeChatId) || chats[0]

  return (
    <div className="h-10 shrink-0 border-b border-border/70 px-2.5 flex items-center justify-between text-xs bg-muted/30">
      {/* Left: Chat Tabs */}
      <div
        ref={chatTabsRef}
        onWheel={(e) => {
          if (e.deltaY !== 0) {
            e.currentTarget.scrollLeft += e.deltaY
          }
        }}
        className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1 max-w-[240px] scroll-smooth"
      >
        {chats.map((chat) => (
          <div
            key={chat.id}
            className={`group flex items-center gap-1.5 px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap transition text-xs shrink-0 select-none ${
              activeChatId === chat.id
                ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
            }`}
            onClick={() => setActiveChatId(chat.id)}
          >
            <MessageSquare className="size-3 shrink-0" />
            {editingChatId === chat.id ? (
              <input
                type="text"
                value={editingTitle}
                onChange={(e) => setEditingTitle(e.target.value)}
                onBlur={onSaveRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') onSaveRename()
                  if (e.key === 'Escape') setEditingChatId(null)
                }}
                autoFocus
                className="bg-card text-foreground border border-primary rounded px-1 text-xs w-20 outline-none"
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span>{chat.title}</span>
            )}

            {chat.badge > 0 && (
              <span className="px-1 py-0.2 rounded-full bg-black/20 text-[10px] font-mono font-medium">
                {chat.badge}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Center / Chat Quick Actions */}
      <div className="flex items-center gap-1 text-muted-foreground border-l border-border/60 pl-2 ml-1 shrink-0">
        <button
          type="button"
          onClick={() => onStartRename(activeChat)}
          title="Ubah Nama Chat"
          className="p-1 rounded-md hover:bg-muted hover:text-foreground transition cursor-pointer"
        >
          <Pencil className="size-3" />
        </button>

        <button
          type="button"
          onClick={onAddNewChat}
          title="Buat Chat Baru (+)"
          className="p-1 rounded-md hover:bg-muted hover:text-foreground transition cursor-pointer"
        >
          <Plus className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenHistory}
          title="Riwayat Percakapan (History)"
          className="p-1 rounded-md hover:bg-muted hover:text-primary transition cursor-pointer"
        >
          <History className="size-3.5" />
        </button>

        {chats.length > 1 && (
          <button
            type="button"
            onClick={(e) => onDeleteChat(activeChatId, e)}
            title="Hapus Chat Ini"
            className="p-1 rounded-md hover:bg-destructive/15 hover:text-destructive transition cursor-pointer"
          >
            <Trash2 className="size-3" />
          </button>
        )}
      </div>

      {/* Right: Export */}
      <div className="flex items-center gap-2 text-muted-foreground ml-auto shrink-0 pl-2">
        <button
          type="button"
          className="flex items-center gap-1 hover:text-foreground text-[11px] transition cursor-pointer font-medium"
        >
          <Download className="size-3" />
          <span className="hidden sm:inline">Export</span>
        </button>
      </div>
    </div>
  )
}

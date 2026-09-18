import * as React from 'react'
import { Bell } from 'lucide-react'

import { ScrollArea } from '#/components/ui/scroll-area'
import type { NotificationItem } from '../types'

interface ByokNotificationListProps {
  notifications: NotificationItem[]
  unreadCount: number
  onMarkAllAsRead: () => void
  onOpenNotification: (notif: NotificationItem) => void
}

export function ByokNotificationList({
  notifications,
  unreadCount,
  onMarkAllAsRead,
  onOpenNotification,
}: ByokNotificationListProps) {
  return (
    <>
      {/* Header Notifikasi */}
      <div className="h-10 shrink-0 border-b border-border/70 px-3.5 flex items-center justify-between text-xs bg-muted/30">
        <div className="flex items-center gap-1.5 truncate">
          <Bell className="size-3.5 text-primary shrink-0" />
          <span className="font-semibold text-foreground">Notifikasi</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-primary/15 text-primary border border-primary/30 text-[10px] font-mono font-medium">
              {unreadCount}
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onMarkAllAsRead}
            className="text-[11px] text-muted-foreground hover:text-primary transition cursor-pointer font-medium"
            title="Tandai semua sudah dibaca"
          >
            Baca semua
          </button>
        )}
      </div>

      {/* Notifikasi List */}
      <ScrollArea className="flex-1 p-2 text-xs">
        {notifications.length === 0 ? (
          <div className="h-44 flex flex-col items-center justify-center text-center text-muted-foreground gap-2 p-4">
            <div className="p-2.5 rounded-full bg-muted/60 text-muted-foreground">
              <Bell className="size-4" />
            </div>
            <p className="text-xs font-medium text-foreground">Tidak ada notifikasi</p>
            <p className="text-[11px] text-muted-foreground max-w-[190px] leading-relaxed">
              Pemberitahuan kendala farmasi dan rujukan akan muncul di sini secara otomatis.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => onOpenNotification(notif)}
                className={`p-3 rounded-xl border transition-all cursor-pointer text-left space-y-1.5 ${
                  !notif.read
                    ? 'bg-card border-primary/40 shadow-xs hover:border-primary/70 hover:shadow-sm'
                    : 'bg-muted/20 border-border/60 hover:bg-muted/40 hover:border-border text-muted-foreground'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    {!notif.read && (
                      <span className="size-1.5 rounded-full bg-primary shrink-0" />
                    )}
                    <span className="text-xs leading-tight truncate">
                      {notif.title}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                    {notif.time}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug line-clamp-2">
                  {notif.description}
                </p>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </>
  )
}

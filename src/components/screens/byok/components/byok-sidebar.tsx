import * as React from 'react'
import { Bell, LayoutDashboard, LogOut } from 'lucide-react'
import { toast } from 'sonner'

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip'

import { signOut } from '#/lib/auth-client'

interface ByokSidebarProps {
  activeSidebarView: 'dashboard' | 'notifications'
  setActiveSidebarView: React.Dispatch<
    React.SetStateAction<'dashboard' | 'notifications'>
  >
  unreadCount: number
}

export function ByokSidebar({
  activeSidebarView,
  setActiveSidebarView,
  unreadCount,
}: ByokSidebarProps) {
  return (
    <aside className="w-11 shrink-0 border-r border-border/80 bg-sidebar flex flex-col items-center justify-between py-3 text-muted-foreground transition-colors">
      {/* Top items */}
      <div className="flex flex-col items-center gap-2">
        {/* Dashboard / File List */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => setActiveSidebarView('dashboard')}
              className={`p-2 rounded-lg transition-all cursor-pointer ${
                activeSidebarView === 'dashboard'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              }`}
            >
              <LayoutDashboard className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="right"
            className="bg-popover border-border text-popover-foreground text-xs"
          >
            Dashboard (List File)
          </TooltipContent>
        </Tooltip>

        {/* Notifikasi */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() =>
                setActiveSidebarView((v) =>
                  v === 'notifications' ? 'dashboard' : 'notifications',
                )
              }
              className={`relative p-2 rounded-lg transition-all cursor-pointer ${
                activeSidebarView === 'notifications'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
              }`}
            >
              <Bell className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive ring-2 ring-sidebar animate-pulse" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="right"
            className="bg-popover border-border text-popover-foreground text-xs"
          >
            {unreadCount > 0
              ? `Notifikasi (${unreadCount} baru)`
              : 'Notifikasi'}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Footer / Logout Button */}
      <div>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={async () => {
                toast.info('Mengakhiri sesi...')
                try {
                  await signOut('/login')
                } catch {
                  if (typeof window !== 'undefined') {
                    window.location.href = '/login'
                  }
                }
              }}
              className="p-2 rounded-lg hover:bg-destructive/15 hover:text-destructive text-muted-foreground transition cursor-pointer"
            >
              <LogOut className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="right"
            className="bg-popover border-border text-popover-foreground text-xs"
          >
            Keluar / Logout
          </TooltipContent>
        </Tooltip>
      </div>
    </aside>
  )
}

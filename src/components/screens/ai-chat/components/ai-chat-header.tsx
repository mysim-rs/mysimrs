import { Building2, LogIn, RotateCcw } from 'lucide-react'
import type { TenantInfo } from '#/lib/tenant'
import { getStaffPortalUrl } from '#/lib/portal'

interface AiChatHeaderProps {
  tenant: TenantInfo
  onSwitchTenant: (org: 'A' | 'B') => void
  onResetChat: () => void
}

export function AiChatHeader({
  tenant,
  onSwitchTenant,
  onResetChat,
}: AiChatHeaderProps) {
  const staffPortalUrl = getStaffPortalUrl()

  return (
    <header className="shrink-0 h-16 border-b border-border/80 bg-background/80 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between shadow-2xs select-none z-20">
      {/* Left Branding */}
      <div className="flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-2xs shrink-0">
          <Building2 className="size-5" />
        </div>

        <div>
          <div className="text-base sm:text-lg font-bold tracking-tight text-foreground leading-tight">
            {tenant.name}
          </div>
        </div>
      </div>

      {/* Right Actions: Tenant Switcher, Reset, Login */}
      <div className="flex items-center gap-2">
        {/* Quick Tenant Switcher */}
        <div className="flex items-center rounded-xl bg-muted/60 p-1 border border-border/80 text-xs">
          <button
            type="button"
            onClick={() => onSwitchTenant('A')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tenant.organization === 'A'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            RS A
          </button>
          <button
            type="button"
            onClick={() => onSwitchTenant('B')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
              tenant.organization === 'B'
                ? 'bg-primary text-primary-foreground shadow-2xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            RS B
          </button>
        </div>

        {/* Reset Chat Button */}
        <button
          type="button"
          onClick={onResetChat}
          title="Mulai Sesi Chat Baru"
          aria-label="Mulai Sesi Chat Baru"
          className="flex size-9 items-center justify-center rounded-xl border border-border/80 bg-background text-muted-foreground hover:bg-muted hover:text-foreground transition shadow-2xs cursor-pointer"
        >
          <RotateCcw className="size-4" />
        </button>

        {/* Login Staff Link */}
        <a
          href={staffPortalUrl}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition shadow-2xs"
        >
          <LogIn className="size-3.5" />
          <span className="hidden sm:inline">Portal Petugas</span>
        </a>
      </div>
    </header>
  )
}

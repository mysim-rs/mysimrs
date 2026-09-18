import { Hospital, LogIn, RotateCcw } from 'lucide-react'
import type { TenantInfo } from '#/lib/tenant'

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
  return (
    <header
      className="shrink-0 flex items-center justify-between px-3.5 py-3 shadow-sm select-none z-10"
      style={{ background: '#535353' }}
    >
      <div className="flex items-center gap-3.5">
        {/* Avatar circle matching #D9D9D9 */}
        <div
          className="flex size-10 items-center justify-center rounded-full shrink-0 shadow-inner"
          style={{ background: '#D9D9D9' }}
        >
          <Hospital className="size-5 text-slate-700" />
        </div>

        <div>
          <div className="text-lg sm:text-xl font-bold tracking-tight text-white leading-tight">
            {tenant.name}
          </div>
          <div className="text-[11px] text-emerald-300 flex items-center gap-1.5 font-medium">
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            AI Triase & Pendaftaran Online • SATUSEHAT
          </div>
        </div>
      </div>

      {/* Top Right Actions: Tenant Switcher + Reset + Login Staf */}
      <div className="flex items-center gap-2">
        {/* Quick Subdomain / Org Selector */}
        <div className="hidden sm:flex items-center rounded-full bg-slate-700/60 p-0.5 border border-slate-600 text-xs">
          <button
            type="button"
            onClick={() => onSwitchTenant('A')}
            className={`rounded-full px-2.5 py-1 font-bold transition ${
              tenant.organization === 'A'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            RS A
          </button>
          <button
            type="button"
            onClick={() => onSwitchTenant('B')}
            className={`rounded-full px-2.5 py-1 font-bold transition ${
              tenant.organization === 'B'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            RS B
          </button>
        </div>

        <button
          type="button"
          onClick={onResetChat}
          title="Mulai Sesi Chat Baru"
          className="rounded-full p-2 text-slate-300 hover:bg-slate-600 hover:text-white transition"
        >
          <RotateCcw className="size-4" />
        </button>

        <a
          href="/login"
          className="flex items-center gap-1.5 rounded-full bg-slate-600/80 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-700 transition border border-slate-500 shadow-xs"
        >
          <LogIn className="size-3.5" />
          <span className="hidden sm:inline">Login Petugas</span>
        </a>
      </div>
    </header>
  )
}

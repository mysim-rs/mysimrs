import * as React from 'react'
import { AlertTriangle, Search } from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Input } from '#/components/ui/input'

export type StatusFilterType =
  | 'all'
  | 'planned'
  | 'waiting'
  | 'in-progress'
  | 'issue'
  | 'referral'
  | 'finished'

export interface FilterStats {
  total: number
  planned: number
  waiting: number
  inProgress: number
  issue: number
  referral: number
  finished: number
}

interface ByokPasienFiltersProps {
  searchQuery: string
  onSearchQueryChange: (query: string) => void
  statusFilter: StatusFilterType
  onStatusFilterChange: (filter: StatusFilterType) => void
  filteredCount: number
  stats: FilterStats
}

export function ByokPasienFilters({
  searchQuery,
  onSearchQueryChange,
  statusFilter,
  onStatusFilterChange,
  filteredCount,
  stats,
}: ByokPasienFiltersProps) {
  return (
    <div className="space-y-3.5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Cari nama pasien, NIK, keluhan, atau nomor antrian..."
            className="pl-9 h-9 text-xs bg-background border-border/80 rounded-xl focus-visible:ring-primary/30"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs"
            >
              ✕
            </button>
          )}
        </div>

        <Badge
          variant="outline"
          className="text-muted-foreground border-border text-xs font-mono w-fit"
        >
          Menampilkan {filteredCount} dari {stats.total} Pasien
        </Badge>
      </div>

      {/* Filter Pills Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-xs">
        <button
          type="button"
          onClick={() => onStatusFilterChange('all')}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
            statusFilter === 'all'
              ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <span>Semua</span>
          <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
            {stats.total}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onStatusFilterChange('planned')}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
            statusFilter === 'planned'
              ? 'bg-slate-500 text-white font-semibold shadow-xs'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <span>Belum Hadir</span>
          <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
            {stats.planned}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('waiting')}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
            statusFilter === 'waiting'
              ? 'bg-amber-500 text-white font-semibold shadow-xs'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <span>Menunggu</span>
          <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
            {stats.waiting}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('in-progress')}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
            statusFilter === 'in-progress'
              ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <span>Sedang Diperiksa</span>
          <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
            {stats.inProgress}
          </span>
        </button>

        {stats.issue > 0 && (
          <button
            type="button"
            onClick={() => onStatusFilterChange('issue')}
            className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'issue'
                ? 'bg-rose-500 text-white font-semibold shadow-xs'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/30 hover:bg-rose-500/20'
            }`}
          >
            <AlertTriangle className="size-3" />
            <span>Ada Kendala</span>
            <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
              {stats.issue}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onStatusFilterChange('referral')}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
            statusFilter === 'referral'
              ? 'bg-sky-500 text-white font-semibold shadow-xs'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <span>Rujukan</span>
          <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
            {stats.referral}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange('finished')}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
            statusFilter === 'finished'
              ? 'bg-emerald-600 text-white font-semibold shadow-xs'
              : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <span>Selesai</span>
          <span className="px-1.5 py-0.2 rounded-full bg-background/30 text-[10px] font-mono">
            {stats.finished}
          </span>
        </button>
      </div>
    </div>
  )
}

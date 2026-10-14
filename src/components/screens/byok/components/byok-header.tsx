import { Building2, Moon, Settings, Sparkles, Sun } from 'lucide-react'

import { getPoliDisplayName } from '#/config/poliklinik'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '#/components/ui/tooltip'

interface ByokHeaderProps {
  isDarkMode: boolean
  toggleDarkMode: () => void
  selectedPoli?: string
}

export function ByokHeader({
  isDarkMode,
  toggleDarkMode,
  selectedPoli,
}: ByokHeaderProps) {
  return (
    <header className="h-12 shrink-0 border-b border-border/80 bg-card/90 backdrop-blur-md px-3.5 flex items-center justify-between text-xs transition-colors shadow-xs">
      {/* Left brand & Assigned Poli Badge (Fixed / Non-switchable) */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-md bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
            <Sparkles className="size-3.5" />
          </div>
          <span className="font-bold text-foreground tracking-tight text-sm">
            My SIM RS{' '}
            <span className="text-primary font-mono text-xs font-semibold ml-1 px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20">
              AI Labs
            </span>
          </span>
        </div>

        {selectedPoli && (
          <div className="flex items-center gap-1.5 pl-2.5 border-l border-border/70">
            <Building2 className="size-3.5 text-primary shrink-0" />
            <span className="font-semibold text-xs text-foreground/90 bg-muted/60 border border-border/80 px-2.5 py-0.5 rounded-md">
              {selectedPoli === 'ALL'
                ? 'Semua Poli Tugas'
                : getPoliDisplayName(selectedPoli)}
            </span>
          </div>
        )}
      </div>

      {/* Right controls: Settings & Dark Mode */}
      <div className="flex items-center gap-1.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition cursor-pointer"
            >
              <Settings className="size-3.5" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="bg-popover text-popover-foreground border-border text-xs">
            Settings
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition cursor-pointer"
              aria-label="Toggle dark mode"
            >
              {isDarkMode ? (
                <Sun className="size-3.5 text-amber-400" />
              ) : (
                <Moon className="size-3.5 text-primary" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent className="bg-popover text-popover-foreground border-border text-xs">
            {isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </TooltipContent>
        </Tooltip>
      </div>
    </header>
  )
}

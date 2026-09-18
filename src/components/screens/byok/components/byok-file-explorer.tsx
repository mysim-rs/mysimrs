import * as React from 'react'
import { ChevronRight, FileCode, FileText, Folder, FolderGit2 } from 'lucide-react'

import { ScrollArea } from '#/components/ui/scroll-area'
import type { CenterDocTab } from '../types'

interface ByokFileExplorerProps {
  activeTabId: string
  onOpenDocTab: (tabDef: Omit<CenterDocTab, 'canClose'>) => void
}

export function ByokFileExplorer({
  activeTabId,
  onOpenDocTab,
}: ByokFileExplorerProps) {
  return (
    <>
      {/* Header List File */}
      <div className="h-10 shrink-0 border-b border-border/70 px-3.5 flex items-center text-xs bg-muted/30">
        <div className="flex items-center gap-2">
          <FolderGit2 className="size-3.5 text-primary" />
          <span className="font-semibold text-foreground">List File</span>
        </div>
      </div>

      {/* Tree items (Clicking opens tab in center panel) */}
      <ScrollArea className="flex-1 p-2 text-xs">
        <div className="space-y-1">
          {/* Folder reference */}
          <button
            type="button"
            className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground transition text-left font-medium"
          >
            <ChevronRight className="size-3 text-muted-foreground/70" />
            <Folder className="size-3.5 text-amber-500/80" />
            <span className="truncate">reference</span>
          </button>

          {/* File 1: Metodologi */}
          <button
            type="button"
            onClick={() =>
              onOpenDocTab({
                id: 'metodologi',
                title: 'metodologi_subjek_...',
                iconType: 'markdown',
                fileName: 'metodologi_subjek_pengumpulan_analisis_bp.md',
                badge: 'MARKDOWN',
                contentId: 'metodologi',
              })
            }
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all ${
              activeTabId === 'metodologi'
                ? 'bg-primary/15 text-primary font-semibold border border-primary/30 shadow-xs'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <FileText className="size-3.5 text-primary shrink-0" />
            <span className="truncate">metodologi_subjek_...</span>
          </button>

          {/* File 2: Perbandingan */}
          <button
            type="button"
            onClick={() =>
              onOpenDocTab({
                id: 'perbandingan',
                title: 'perbandingan_artikel...',
                iconType: 'markdown',
                fileName: 'perbandingan_artikel_terkait.md',
                badge: 'MARKDOWN',
                contentId: 'perbandingan',
              })
            }
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all ${
              activeTabId === 'perbandingan'
                ? 'bg-primary/15 text-primary font-semibold border border-primary/30 shadow-xs'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <FileText className="size-3.5 text-primary/80 shrink-0" />
            <span className="truncate">perbandingan_artik...</span>
          </button>

          {/* File 3: Pyproject */}
          <button
            type="button"
            onClick={() =>
              onOpenDocTab({
                id: 'pyproject',
                title: 'pyproject.toml',
                iconType: 'code',
                fileName: 'pyproject.toml',
                badge: 'CONFIG',
                contentId: 'pyproject',
              })
            }
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all ${
              activeTabId === 'pyproject'
                ? 'bg-primary/15 text-primary font-semibold border border-primary/30 shadow-xs'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <FileCode className="size-3.5 text-secondary-foreground shrink-0" />
            <span className="truncate">pyproject.toml</span>
          </button>

          {/* File 4: Rumusan Masalah */}
          <button
            type="button"
            onClick={() =>
              onOpenDocTab({
                id: 'rumusan',
                title: 'rumusan_masalah_da...',
                iconType: 'markdown',
                fileName: 'rumusan_masalah_dan_hipotesis.md',
                badge: 'MARKDOWN',
                contentId: 'rumusan',
              })
            }
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all ${
              activeTabId === 'rumusan'
                ? 'bg-primary/15 text-primary font-semibold border border-primary/30 shadow-xs'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <FileText className="size-3.5 text-primary/80 shrink-0" />
            <span className="truncate">rumusan_masalah_da...</span>
          </button>

          {/* File 5: Urgensi */}
          <button
            type="button"
            onClick={() =>
              onOpenDocTab({
                id: 'urgensi',
                title: 'urgensi_dan_kontribu...',
                iconType: 'markdown',
                fileName: 'urgensi_dan_kontribusi_penelitian_bp.md',
                badge: 'MARKDOWN',
                contentId: 'urgensi',
              })
            }
            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all ${
              activeTabId === 'urgensi'
                ? 'bg-primary/15 text-primary font-semibold border border-primary/30 shadow-xs'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <FileText className="size-3.5 text-primary shrink-0" />
            <span className="truncate">urgensi_dan_kontri...</span>
          </button>
        </div>
      </ScrollArea>
    </>
  )
}

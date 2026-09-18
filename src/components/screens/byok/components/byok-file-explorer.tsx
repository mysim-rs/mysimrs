import { FileCode, FileText, FolderGit2, Inbox } from 'lucide-react'

import { ScrollArea } from '#/components/ui/scroll-area'
import type { CenterDocTab } from '../types'

export interface ExplorerFileItem {
  id: string
  title: string
  iconType: 'markdown' | 'code' | 'notebook' | 'notification' | 'patient' | 'history'
  fileName: string
  badge?: string
  contentId: string
}

interface ByokFileExplorerProps {
  activeTabId: string
  onOpenDocTab: (tabDef: Omit<CenterDocTab, 'canClose'>) => void
  files?: ExplorerFileItem[]
}

export function ByokFileExplorer({
  activeTabId,
  onOpenDocTab,
  files = [],
}: ByokFileExplorerProps) {
  return (
    <>
      {/* Header List File */}
      <div className="h-10 shrink-0 border-b border-border/70 px-3.5 flex items-center justify-between text-xs bg-muted/30">
        <div className="flex items-center gap-2">
          <FolderGit2 className="size-3.5 text-primary" />
          <span className="font-semibold text-foreground">List File</span>
        </div>
        {files.length > 0 && (
          <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.2 rounded bg-muted">
            {files.length}
          </span>
        )}
      </div>

      {/* Tree items (Empty by default when first opening the screen) */}
      <ScrollArea className="flex-1 p-2 text-xs">
        {files.length === 0 ? (
          <div className="flex flex-col items-center justify-center min-h-48 p-4 text-center text-muted-foreground">
            <Inbox className="size-8 text-muted-foreground/30 mb-2 stroke-[1.5]" />
            <p className="font-medium text-xs text-foreground/80">Tidak ada berkas</p>
            <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
              Berkas rekam medis yang dibuka akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {files.map((file) => {
              const isActive = activeTabId === file.id
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onOpenDocTab(file)}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-all ${
                    isActive
                      ? 'bg-primary/15 text-primary font-semibold border border-primary/30 shadow-xs'
                      : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                  }`}
                >
                  {file.iconType === 'code' ? (
                    <FileCode className="size-3.5 text-secondary-foreground shrink-0" />
                  ) : (
                    <FileText className="size-3.5 text-primary shrink-0" />
                  )}
                  <span className="truncate">{file.title}</span>
                </button>
              )
            })}
          </div>
        )}
      </ScrollArea>
    </>
  )
}

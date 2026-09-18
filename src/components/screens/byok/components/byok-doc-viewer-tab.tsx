import * as React from 'react'

import { ByokCodeComputeViewer } from './doc-viewers/byok-code-compute-viewer'
import { ByokMetodologiViewer } from './doc-viewers/byok-metodologi-viewer'
import { ByokResearchArticlesViewer } from './doc-viewers/byok-research-articles-viewer'
import { ByokUrgensiViewer } from './doc-viewers/byok-urgensi-viewer'

interface ByokDocViewerTabProps {
  activeTabId: string
}

export function ByokDocViewerTab({ activeTabId }: ByokDocViewerTabProps) {
  if (activeTabId === 'metodologi') {
    return <ByokMetodologiViewer />
  }

  if (activeTabId === 'urgensi') {
    return <ByokUrgensiViewer />
  }

  if (activeTabId === 'compute' || activeTabId === 'pyproject') {
    return <ByokCodeComputeViewer mode={activeTabId} />
  }

  if (
    activeTabId === 'perbandingan' ||
    activeTabId === 'rumusan' ||
    activeTabId === 's41598'
  ) {
    return <ByokResearchArticlesViewer articleId={activeTabId} />
  }

  return null
}

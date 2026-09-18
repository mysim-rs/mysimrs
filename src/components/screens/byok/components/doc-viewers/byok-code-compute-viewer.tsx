import * as React from 'react'

interface ByokCodeComputeViewerProps {
  mode: 'compute' | 'pyproject'
}

export function ByokCodeComputeViewer({ mode }: ByokCodeComputeViewerProps) {
  if (mode === 'compute') {
    return (
      <div className="max-w-3xl mx-auto space-y-4 text-xs font-mono pb-12">
        <div className="p-4 bg-muted/40 rounded-xl border border-border/80 text-foreground space-y-2">
          <p className="text-primary font-semibold">
            $ srun --gres=gpu:a100:1 --pty bash
          </p>
          <p className="text-muted-foreground">
            Initializing compute instance for ECG-PPG deep representation
            learning...
          </p>
          <p className="text-muted-foreground/80">
            Epoch [1/100] Loss: 0.0412 MAE: 4.18 mmHg (PAS) Val_Loss: 0.0451
          </p>
          <p className="text-muted-foreground/80">
            Epoch [2/100] Loss: 0.0389 MAE: 3.92 mmHg (PAS) Val_Loss: 0.0410
          </p>
          <p className="text-primary font-medium">
            [Ready] Compute kernel active.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 text-xs font-mono pb-12">
      <pre className="p-4 bg-muted/40 rounded-xl border border-border/80 text-foreground overflow-x-auto leading-relaxed">
        {`[project]
name = "kdense-bp-estimation"
version = "0.9.6"
description = "Multimodal ECG & PPG continuous BP inference"
dependencies = [
    "torch>=2.4.0",
    "wfdb>=4.1.2",
    "scipy>=1.14.0",
    "numpy>=2.0.0",
    "matplotlib>=3.9.0"
]`}
      </pre>
    </div>
  )
}

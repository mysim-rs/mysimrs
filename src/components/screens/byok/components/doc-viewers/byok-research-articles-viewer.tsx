import * as React from 'react'

interface ByokResearchArticlesViewerProps {
  articleId: 'perbandingan' | 'rumusan' | 's41598'
}

export function ByokResearchArticlesViewer({
  articleId,
}: ByokResearchArticlesViewerProps) {
  if (articleId === 'perbandingan') {
    return (
      <article className="max-w-3xl mx-auto space-y-4 text-sm pb-12">
        <h1 className="text-xl font-bold text-foreground">
          Perbandingan Artikel Terkait (State of the Art)
        </h1>
        <p className="text-muted-foreground text-xs leading-relaxed">
          Tinjauan sistematis literatur terkait estimasi BP non-invasif
          continuous:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-xs text-muted-foreground">
          <li>
            <strong className="text-foreground">Kachuee et al. (2016):</strong>{' '}
            Pendekatan PTT univariat rentan pergeseran baseline tubuh.
          </li>
          <li>
            <strong className="text-foreground">Slapničar et al. (2019):</strong>{' '}
            ResNet spektrogram PPG menghasilkan akurasi tinggi namun butuh
            kalibrasi berulang.
          </li>
          <li>
            <strong className="text-foreground">Penelitian Ini:</strong>{' '}
            Integrasi arsitektur fusi ECG+PPG dengan mekanisme deteksi sinyal
            noise otomatis.
          </li>
        </ul>
      </article>
    )
  }

  if (articleId === 'rumusan') {
    return (
      <article className="max-w-3xl mx-auto space-y-4 text-sm pb-12">
        <h1 className="text-xl font-bold text-foreground">
          Rumusan Masalah dan Hipotesis Riset
        </h1>
        <p className="text-muted-foreground text-xs leading-relaxed">
          Bagaimana model deep learning multimodal dapat mempertahankan performa
          generalisasi estimasi tekanan darah sistolik dan diastolik ketika diuji
          pada subjek pasien baru tanpa memerlukan kalibrasi individual?
        </p>
      </article>
    )
  }

  return (
    <article className="max-w-3xl mx-auto space-y-4 text-sm pb-12">
      <h1 className="text-xl font-bold text-foreground">
        Nature Scientific Reports (s41598) Benchmark
      </h1>
      <p className="text-muted-foreground text-xs leading-relaxed">
        Dataset rujukan standar benchmark internasional untuk verifikasi model
        sinyal biomedis kardiovaskular.
      </p>
    </article>
  )
}

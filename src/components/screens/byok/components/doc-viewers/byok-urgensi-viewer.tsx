import * as React from 'react'
import { Copy, Download } from 'lucide-react'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'

export function ByokUrgensiViewer() {
  return (
    <article className="max-w-3xl mx-auto space-y-5 text-sm leading-relaxed pb-12">
      <div className="space-y-3 text-muted-foreground text-[13px]">
        <p>
          <strong className="text-foreground font-semibold">
            pemantauan jarak jauh:
          </strong>{' '}
          membantu menentukan kapan pasien perlu dihubungi atau dievaluasi
          kembali;
        </p>
        <p>
          <strong className="text-foreground font-semibold">
            dokumentasi kualitas data:
          </strong>{' '}
          menyampaikan{' '}
          <em className="text-foreground font-sans italic">
            confidence/quality flag
          </em>{' '}
          agar dokter mengetahui apakah suatu estimasi layak ditafsirkan.
        </p>
        <p className="text-muted-foreground leading-normal">
          Klaim tersebut harus diposisikan sebagai{' '}
          <strong className="text-foreground font-semibold">
            potensi translasi
          </strong>
          , bukan manfaat klinis yang sudah terbukti oleh studi pengembangan
          model. Diagnosis, penyesuaian obat, dan keputusan terapi tetap
          memerlukan penilaian klinis serta pengukuran rujukan tervalidasi.
        </p>
      </div>

      <div className="pt-2">
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Paragraf urgensi siap pakai
        </h2>
      </div>

      <p className="text-muted-foreground text-[13px] leading-relaxed">
        Hipertensi dan variasi tekanan darah merupakan faktor penting dalam
        risiko kardiovaskular, sehingga pemantauan BP yang lebih nyaman dan
        lebih sering melalui perangkat tanpa manset berpotensi mendukung
        deteksi serta pemantauan longitudinal. Meskipun demikian, kegunaan
        klinis sistem berbasis machine learning tidak ditentukan hanya oleh
        akurasi pada data pelatihan atau pemisahan data berbasis segmen.
      </p>

      <div className="pt-3">
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Ringkasan kontribusi ilmiah dan praktis
        </h2>
      </div>

      {/* Table Container */}
      <div className="relative rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 z-10 text-muted-foreground">
          <button
            type="button"
            title="Copy Table"
            className="p-1 rounded-md hover:bg-muted hover:text-foreground transition cursor-pointer"
          >
            <Copy className="size-3.5" />
          </button>
          <button
            type="button"
            title="Download Table"
            className="p-1 rounded-md hover:bg-muted hover:text-foreground transition cursor-pointer"
          >
            <Download className="size-3.5" />
          </button>
        </div>

        <Table>
          <TableHeader className="bg-muted/50 border-b border-border/80">
            <TableRow className="border-border/80 hover:bg-transparent">
              <TableHead className="w-[140px] text-foreground font-semibold text-xs py-2.5">
                Dimensi
              </TableHead>
              <TableHead className="text-foreground font-semibold text-xs py-2.5 pr-14">
                Kontribusi penelitian Anda
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="text-xs text-muted-foreground divide-y divide-border/60">
            <TableRow className="border-border/60 hover:bg-muted/30">
              <TableCell className="font-semibold text-foreground align-top py-2.5">
                Ilmiah
              </TableCell>
              <TableCell className="leading-relaxed py-2.5">
                Menguji{' '}
                <em className="italic font-sans text-foreground">
                  external validity
                </em>{' '}
                pada level subjek, bukan mengandalkan validasi segmen acak.
              </TableCell>
            </TableRow>
            <TableRow className="border-border/60 hover:bg-muted/30">
              <TableCell className="font-semibold text-foreground align-top py-2.5">
                Metodologis
              </TableCell>
              <TableCell className="leading-relaxed py-2.5">
                Menggunakan split berbasis pasien, metrik
                galat/bias/ketidakpastian, dan analisis menurut kualitas
                sinyal.
              </TableCell>
            </TableRow>
            <TableRow className="border-border/60 hover:bg-muted/30">
              <TableCell className="font-semibold text-foreground align-top py-2.5">
                Teknis
              </TableCell>
              <TableCell className="leading-relaxed py-2.5">
                Menilai trade-off antara ECG+PPG dan PPG saja, termasuk kondisi
                saat prediksi perlu ditolak.
              </TableCell>
            </TableRow>
            <TableRow className="border-border/60 hover:bg-muted/30">
              <TableCell className="font-semibold text-foreground align-top py-2.5">
                Klinis potensial
              </TableCell>
              <TableCell className="leading-relaxed py-2.5">
                Menyediakan bukti apakah model cukup andal untuk{' '}
                <strong className="text-foreground font-semibold">
                  dipertimbangkan
                </strong>{' '}
                pada pemantauan dan triase.
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </article>
  )
}

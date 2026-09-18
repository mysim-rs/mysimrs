import { FileSearch, Inbox, Search } from 'lucide-react'
import { useDispatch } from 'react-redux'

import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Card, CardContent } from '#/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { logger } from '#/lib/logger'
import { setAdministrasiView } from '#/store/app-slice'
import type { AppDispatch } from '#/store/store'

export function AdministrasiRujukanScreen() {
  const dispatch = useDispatch<AppDispatch>()

  const goBack = () => {
    logger.info('administrasi.rujukan_back_clicked')
    dispatch(setAdministrasiView('home'))
  }

  return (
    <main
      id="main-content"
      className="min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-6xl">
        <Card className="overflow-hidden border-slate-200 bg-white/90 shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700">
                <FileSearch className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-bold text-slate-950">Daftar permintaan</h2>
                <p className="text-sm text-slate-600">
                  Data terbaru dari loket administrasi.
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className="w-fit border-cyan-200 bg-cyan-50 text-cyan-800"
            >
              0 permintaan
            </Badge>
          </div>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <caption className="sr-only">
                  Daftar permintaan rujukan pasien
                </caption>
                <TableHeader>
                  <TableRow className="bg-slate-50 hover:bg-slate-50">
                    <TableHead className="w-20">No</TableHead>
                    <TableHead>Rumah sakit tujuan</TableHead>
                    <TableHead>Permintaan poli</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell colSpan={4} className="h-72 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center justify-center">
                        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                          <Inbox className="size-7" aria-hidden="true" />
                        </div>
                        <h3 className="font-semibold text-slate-950">
                          Belum ada permintaan rujukan
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          Permintaan baru akan muncul di sini setelah dikirim
                          dari proses pendaftaran.
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          className="mt-3 min-h-11 text-cyan-700 hover:text-cyan-900"
                          onClick={() =>
                            logger.info('administrasi.rujukan_refresh_clicked')
                          }
                        >
                          <Search className="size-4" aria-hidden="true" />
                          Muat ulang nanti
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

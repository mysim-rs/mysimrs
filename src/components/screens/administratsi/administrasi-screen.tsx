import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { Header } from '#/components/header'
import { AdministrasiHomeScreen } from '#/components/screens/administratsi/administrasi-home-screen'
import { AdministrasiRescheduleScreen } from '#/components/screens/administratsi/administrasi-reschedule-screen'
import { AdministrasiRujukanScreen } from '#/components/screens/administratsi/administrasi-rujukan-screen'
import { signOut } from '#/lib/auth-client'
import { logger } from '#/lib/logger'
import { setAdministrasiView } from '#/store/app-slice'
import type { AppDispatch, RootState } from '#/store/store'

export function AdministrasiScreen() {
  const dispatch = useDispatch<AppDispatch>()
  const administrasiView = useSelector(
    (state: RootState) => state.app.administrasiView,
  )

  useEffect(() => {
    logger.debug('administrasi.view_rendered', { view: administrasiView })
  }, [administrasiView])

  const goBack = () => {
    logger.info('administrasi.header_back_clicked')
    dispatch(setAdministrasiView('home'))
  }

  return (
    <div className="min-h-screen bg-transparent">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-slate-950 focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white"
      >
        Lewati ke konten utama
      </a>
      <Header
        title={
          administrasiView === 'rujukan'
            ? 'Rujukan'
            : administrasiView === 'reschedule'
              ? 'Ubah Jadwal Kunjungan'
              : 'Home'
        }
        onBack={administrasiView !== 'home' ? goBack : undefined}
        onLogout={signOut}
      />
      {administrasiView === 'rujukan' ? (
        <AdministrasiRujukanScreen />
      ) : administrasiView === 'reschedule' ? (
        <AdministrasiRescheduleScreen dispatch={dispatch} />
      ) : (
        <AdministrasiHomeScreen />
      )}
    </div>
  )
}

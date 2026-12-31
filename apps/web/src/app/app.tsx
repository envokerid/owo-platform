// SPDX-License-Identifier: EPL-2.0

import { useEffect, type ReactNode } from 'react'
import { PopupHost } from './popup-host'
import { RouteView } from './route-view'
import { startWindowState } from './window-state'
import { TooltipProvider } from '@/components/ui/tooltip'
import { startTheme } from '@/lib/theme'

export function App (): ReactNode {
  useEffect(() => {
    const stops = [startTheme(), startWindowState()]
    return () => {
      for (const stop of stops) stop()
    }
  }, [])

  return (
    <TooltipProvider delay={300}>
      <RouteView />
      <PopupHost />
    </TooltipProvider>
  )
}

// SPDX-License-Identifier: EPL-2.0

import { type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { PopupHost } from '@/app/popup-host'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { startTheme } from '@/lib/theme'
import { startWindowState } from '@/app/window-state'
import { showPopup } from '@/platform/popups'
import { prepare } from './prepare'
import { loadCase, readParams, report, showCases, type Story, type StoryCase } from './story'
import '@/styles/platform-theme.scss'
import '@/styles/globals.css'

/** Callback props report to the gallery, unless the case sets them. */
function reactProps (current: StoryCase): Record<string, unknown> {
  return { ...current.props, ...current.reactProps }
}

function Case ({ story, current }: { story: Story, current: StoryCase }): ReactNode {
  if (current.render !== undefined) {
    const Render = current.render
    return <Render />
  }
  const Component = story.component
  if (Component === undefined) return null
  if (current.popup === undefined) return <Component {...reactProps(current)} />

  const open = (element: HTMLElement): void => {
    const position = current.popup === 'anchor' ? element : current.popup
    showPopup(Component, reactProps(current), position as any, (result) => {
      report('close', result)
    })
  }
  return (
    <Button id='open' onClick={(event) => { open(event.currentTarget) }}>
      open
    </Button>
  )
}

const params = readParams(window.location.search)
const { story } = await loadCase(params)
await prepare(params, story)
startTheme()
startWindowState()
const root = createRoot(document.getElementById('root') as HTMLElement)

showCases(story, (current, name) => {
  root.render(
    <TooltipProvider key={name} delay={300}>
      <div id='story' className='p-4' style={{ width: current.width, height: current.height }}>
        <Case story={story} current={current} />
      </div>
      <PopupHost />
    </TooltipProvider>
  )
}, params.name)

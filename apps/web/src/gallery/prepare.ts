// SPDX-License-Identifier: EPL-2.0

import { configurePlatform } from '@hcengineering/prod/src/platform'
import { initializeLanguage } from '@hcengineering/theme'
import type { FrameParams, Story } from './story'

/** The same start for both frames: language files, icons, plugins and, when asked for, a client with demo data. */
export async function prepare (params: FrameParams, story: Story): Promise<void> {
  localStorage.setItem('theme', params.theme)
  localStorage.setItem('language', params.language)
  await configurePlatform()
  await initializeLanguage()
  if (story.data === true) {
    const { connectDemoClient } = await import('./demo-client')
    await connectDemoClient()
  }
}

// SPDX-License-Identifier: EPL-2.0

import { configurePlatform } from '@hcengineering/prod/src/platform'
import { createRoot } from 'react-dom/client'
import { App } from './app/app'
import './styles/platform-theme.scss'
import './styles/globals.css'

const root = document.getElementById('root')
if (root === null) throw new Error('index.html has no #root')

await configurePlatform()
createRoot(root).render(<App />)

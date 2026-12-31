// SPDX-License-Identifier: EPL-2.0

import { useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Button } from '@/components/ui/button'
import { startTheme } from '@/lib/theme'
import { stories, storyId, type Story } from './story'
import '@/styles/platform-theme.scss'
import '@/styles/globals.css'

const ids = Object.keys(stories).map(storyId).sort()
const languages = ['en', 'de', 'es', 'fr', 'it', 'cs', 'pl', 'pt', 'pt-br', 'ru', 'tr', 'ja', 'ko', 'zh']

interface FrameProps {
  title: string
  src: string
}

function Frame ({ title, src }: FrameProps): ReactNode {
  return (
    <section className='flex min-w-0 flex-1 flex-col'>
      <h2 className='pb-1 text-xs text-muted-foreground'>{title}</h2>
      <iframe key={src} title={title} src={src} className='h-80 w-full resize-y rounded-md border bg-background' />
    </section>
  )
}

/** Development tool: the Svelte original and the React version of each component with the same data. */
function Gallery (): ReactNode {
  const [id, setId] = useState(() => window.location.hash.slice(1) || ids[0])
  const [theme, setTheme] = useState('theme-light')
  const [language, setLanguage] = useState('en')
  const [story, setStory] = useState<Story>()
  const [log, setLog] = useState<string[]>([])

  useEffect(() => {
    window.location.hash = id
    setLog([])
    void stories[`../${id}.story.tsx`]?.().then(setStory)
  }, [id])

  useEffect(() => {
    const onMessage = ({ data, source }: MessageEvent): void => {
      if (data?.gallery !== true) return
      const frame = [...document.querySelectorAll('iframe')].find((item) => item.contentWindow === source)
      setLog((lines) => [`${frame?.title ?? '?'}: ${data.event} ${data.value}`, ...lines].slice(0, 50))
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
    }
  }, [])

  return (
    <div className='flex h-full'>
      <nav aria-label='Components' className='w-72 shrink-0 overflow-auto border-r bg-sidebar p-2'>
        {ids.map((item) => (
          <Button
            key={item}
            variant='ghost'
            size='sm'
            aria-pressed={item === id}
            className='w-full justify-start'
            onClick={() => { setId(item) }}
          >
            {item}
          </Button>
        ))}
      </nav>
      <main className='flex-1 overflow-auto p-4'>
        <div className='flex items-center gap-2 pb-4'>
          <h1 className='flex-1 text-base text-caption'>{id}</h1>
          <Button size='sm' onClick={() => { setTheme(theme === 'theme-light' ? 'theme-dark' : 'theme-light') }}>
            {theme}
          </Button>
          {languages.map((item) => (
            <Button
              key={item}
              size='xs'
              variant='ghost'
              aria-pressed={item === language}
              onClick={() => { setLanguage(item) }}
            >
              {item}
            </Button>
          ))}
        </div>
        {Object.keys(story?.cases ?? {}).map((name) => {
          const query = new URLSearchParams({ story: id, case: name, theme, lang: language }).toString()
          return (
            <article key={name} className='pb-6'>
              <h3 className='pb-1 font-medium text-caption'>{name}</h3>
              <div className='flex gap-4'>
                <Frame title={`Svelte: ${name}`} src={`/__svelte/gallery-svelte.html?${query}`} />
                <Frame title={`React: ${name}`} src={`/gallery-react.html?${query}`} />
              </div>
            </article>
          )
        })}
        <pre aria-label='Events' className='text-xs text-muted-foreground'>{log.join('\n')}</pre>
      </main>
    </div>
  )
}

startTheme()
createRoot(document.getElementById('root') as HTMLElement).render(<Gallery />)

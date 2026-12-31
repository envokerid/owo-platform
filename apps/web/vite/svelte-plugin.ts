// SPDX-License-Identifier: EPL-2.0

import { compile, preprocess } from 'svelte/compiler'
import sveltePreprocess from 'svelte-preprocess'
import type { Plugin } from 'vite'

/** Compiles the Svelte 4 originals for the gallery. The official plugin for this Vite needs Svelte 5. */
export function sveltePlugin (): Plugin {
  const styles = new Map<string, string>()
  const preprocessor = sveltePreprocess({ sourceMap: false, scss: { quietDeps: true, silenceDeprecations: ['import', 'legacy-js-api'] } })
  return {
    name: 'svelte-4',
    enforce: 'pre',
    resolveId (id) {
      if (styles.has(id)) return id
    },
    load (id) {
      return styles.get(id)
    },
    async transform (code, id) {
      const [file] = id.split('?')
      if (!file.endsWith('.svelte')) return
      const source = await preprocess(code, preprocessor, { filename: file })
      const { js, css } = compile(source.code, { filename: file, css: 'external', dev: false })
      if (css.code === null || css.code === '') return { code: js.code, map: js.map }
      const styleId = `${file}.css`
      styles.set(styleId, css.code)
      return { code: `import ${JSON.stringify(styleId)}\n${js.code}`, map: null }
    }
  }
}

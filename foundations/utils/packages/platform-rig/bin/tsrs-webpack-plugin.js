const { join } = require('path')
const { runTsrs, getProjectFiles } = require('./tsrs')

const PLUGIN = 'TsrsWebpackPlugin'

/**
 * Type checks the project next to the webpack config on every compilation.
 * In watch mode the build never waits for the check, errors are printed when they are ready.
 * In a single run they are added to the compilation, so they fail the build.
 */
class TsrsWebpackPlugin {
  apply(compiler) {
    const logger = compiler.getInfrastructureLogger(PLUGIN)
    let watching = false
    let abortController
    let check = Promise.resolve([])
    let projectFiles = Promise.resolve([])

    compiler.hooks.watchRun.tap(PLUGIN, () => {
      watching = true
    })

    compiler.hooks.compilation.tap(PLUGIN, (compilation) => {
      if (compilation.compiler !== compiler) return
      abortController?.abort()
      abortController = new AbortController()
      check = runTsrs(['--noEmit'], { cwd: compiler.context, signal: abortController.signal })
      projectFiles = getProjectFiles(compiler.context)
    })

    compiler.hooks.afterCompile.tapPromise(PLUGIN, async (compilation) => {
      if (compilation.compiler !== compiler) return
      compilation.fileDependencies.add(join(compiler.context, 'tsconfig.json'))
      // webpack does not load declaration files, so watch what the tsconfig includes. The folder is for new files.
      compilation.fileDependencies.addAll(await projectFiles)
      compilation.contextDependencies.add(join(compiler.context, 'src'))
      if (watching) return
      for (const error of await check) {
        compilation.errors.push(new compiler.webpack.WebpackError(error))
      }
    })

    compiler.hooks.done.tap(PLUGIN, async (stats) => {
      if (!watching || stats.compilation.compiler !== compiler) return
      const current = check
      const errors = await current
      // a newer compilation has started, it reports its own result
      if (current !== check) return
      if (errors.length === 0) {
        logger.info('No type errors found.')
        return
      }
      logger.error(`${errors.join('\n')}\nFound ${errors.length} type error(s).`)
    })

    compiler.hooks.watchClose.tap(PLUGIN, () => {
      abortController?.abort()
    })
  }
}

module.exports = { TsrsWebpackPlugin }

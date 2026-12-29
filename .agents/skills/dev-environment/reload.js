// SPDX-License-Identifier: EPL-2.0
// Keeps the given services on the current code: bundles them again when a file they use changes,
// copies the bundle into the running container and restarts it. No image is built.
// Started by "dev-env.sh reload" with IMAGE=FOLDER arguments.
const { execFile, execFileSync } = require('child_process')
const { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } = require('fs')
const path = require('path')
const { promisify } = require('util')

const { DEV_REPO: repo, DEV_PROJECT: project, DEV_RELOAD: copies } = process.env
const esbuild = require(path.join(repo, 'common/scripts/node_modules/esbuild'))
const docker = async (...args) => await promisify(execFile)('docker', args, { maxBuffer: 1 << 26 })

function log (name, text) {
  console.log(`${new Date().toTimeString().slice(0, 8)} ${name}: ${text}`)
}

// Shared packages export their built lib folder. Reading src instead makes an edit count without a Rush build.
const useSources = {
  name: 'use-sources',
  setup (build) {
    const sources = new Map()
    build.onResolve({ filter: /^@hcengineering\/[^/]+$/ }, ({ path: name, resolveDir }) => {
      for (let dir = resolveDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
        const link = path.join(dir, 'node_modules', name)
        if (!sources.has(link)) sources.set(link, existsSync(link) ? path.join(realpathSync(link), 'src/index.ts') : '')
        const source = sources.get(link)
        if (source !== '') return existsSync(source) ? { path: source } : undefined
      }
    })
  }
}

// The entry, externals and versions come from the service's own bundle script, so they cannot drift apart.
function bundleOptions (folder) {
  const script = JSON.parse(readFileSync(path.join(folder, 'package.json'), 'utf8')).scripts.bundle
  const values = (name) => [...script.matchAll(new RegExp(`--${name}=(\\S+)`, 'g'))].map((it) => it[1])
  const version = (file) =>
    execFileSync('node', [path.join(repo, 'common/scripts', file)], { cwd: folder }).toString().trim()

  const define = { 'process.env.VERSION': version('show_tag.js') }
  if (values('define').includes('MODEL_VERSION')) define['process.env.MODEL_VERSION'] = version('show_version.js')
  if (values('define').includes('GIT_REVISION')) define['process.env.GIT_REVISION'] = '"reload"'

  return {
    absWorkingDir: folder,
    entryPoints: [values('entry').pop() ?? 'src/index.ts'],
    external: ['snappy', ...values('external')],
    define,
    bundle: true,
    platform: 'node',
    keepNames: true,
    outfile: 'bundle/bundle.js',
    write: false,
    logLevel: 'silent',
    // esbuild does not look for the tsconfig of files that a plugin found, and models need decorators.
    tsconfigRaw: { compilerOptions: { target: 'esnext', experimentalDecorators: true } },
    plugins: [useSources]
  }
}

async function runningContainers () {
  const { stdout: ids } = await docker('ps', '-q', '--filter', `label=com.docker.compose.project=${project}`)
  if (ids.trim() === '') return new Map()
  const service = '{{index .Config.Labels "com.docker.compose.service"}}'
  const format = `{{.Config.Image}} {{.Id}} {{.Config.WorkingDir}} ${service} {{.RestartCount}}`
  // It fails when a container has just been removed, but still prints the others.
  const { stdout } = await docker('inspect', '-f', format, ...ids.trim().split('\n')).catch((err) => err)
  return new Map(
    stdout.trim().split('\n').map((line) => {
      const [image, id, dir, service, crashes] = line.split(' ')
      return [image, { id, dir, service, crashes: Number(crashes) }]
    })
  )
}

// Docker counts only the restarts it made because the service stopped, and starts at 0 again after "docker restart".
async function reportCrash (service, container) {
  if (container.crashes === 0 || service.crashed === service.applied) return
  service.crashed = service.applied
  const logs = await docker('logs', '--tail', '15', container.id)
  const output = `${logs.stdout}${logs.stderr}`
  log(service.name, `the new code STOPPED after it was started. Fix it and save again. Its last output:\n${output}`)
}

async function apply (service, container) {
  const { name, bundle } = service
  if (bundle === undefined || container === undefined || service.busy) return
  const version = `${container.id} ${bundle.hash}`
  if (version === service.applied) return

  service.busy = true
  try {
    const copy = path.join(copies, `${container.service}.js`)
    writeFileSync(copy, bundle.contents)
    await docker('cp', copy, `${container.id}:${container.dir}/bundle.js`)
    await docker('restart', '-t', '5', container.id)
    if (service.applied?.endsWith(bundle.hash)) {
      log(name, 'the container was replaced, put the new code back')
    } else {
      const seconds = ((Date.now() - service.changed) / 1000).toFixed(1)
      log(name, `restarted with the new code, ${seconds} s after the change was seen`)
    }
    service.applied = version
    service.failure = undefined
  } catch (err) {
    if (err.message !== service.failure) log(name, `could not update the container, trying again: ${err.message}`)
    service.failure = err.message
    return
  } finally {
    service.busy = false
  }
  await update()
}

const services = process.argv.slice(2).map((arg) => {
  const [name, folder] = arg.split('=')
  return { name, folder: path.join(repo, folder) }
})

// Also run on a timer: "up" can replace a container by one that starts from its image, Docker can fail for a
// moment, and a service can stop some time after its start.
async function update () {
  const before = services.map((it) => it.applied)
  const containers = await runningContainers()
  await Promise.all(
    services.map(async (service, i) => {
      const container = containers.get(`${project}/${service.name}`)
      const current = service.bundle !== undefined && `${container?.id} ${service.bundle.hash}` === service.applied
      if (current && service.applied === before[i]) await reportCrash(service, container)
      else await apply(service, container)
    })
  )
}

async function watch (service) {
  const options = bundleOptions(service.folder)
  options.plugins.push({
    name: 'apply',
    setup (build) {
      let started = 0
      build.onStart(() => {
        started = Date.now()
      })
      build.onEnd(async ({ errors, outputFiles }) => {
        if (errors.length > 0) {
          const text = await esbuild.formatMessages(errors, { kind: 'error', color: process.stdout.isTTY })
          log(service.name, `BUILD FAILED, the last working version keeps running\n${text.join('')}`)
          return
        }
        if (outputFiles[0].hash === service.bundle?.hash) {
          log(service.name, 'built, nothing changed for this service')
          return
        }
        service.bundle = outputFiles[0]
        service.changed = started
        update().catch((err) => log(service.name, err.message))
      })
    }
  })
  await (await esbuild.context(options)).watch()
}

async function main () {
  mkdirSync(copies, { recursive: true })
  const containers = await runningContainers()
  const stopped = services.filter((it) => !containers.has(`${project}/${it.name}`)).map((it) => it.name)
  if (stopped.length > 0) throw new Error(`not running: ${stopped.join(', ')}. Start them with dev-env.sh up`)
  console.log(`Reloading ${services.map((it) => it.name).join(', ')}. Ctrl-C ends it.`)
  await Promise.all(services.map(watch))
  setInterval(() => {
    update().catch((err) => console.error(`dev-env: ${err.message}`))
  }, 5000)
}

main().catch((err) => {
  console.error(`dev-env: ${err.message}`)
  process.exit(1)
})

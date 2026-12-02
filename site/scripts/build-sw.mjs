import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { getManifest, injectManifest } from 'workbox-build'

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(site, '../dist')
const config = {
  globDirectory: dist,
  globPatterns: ['**/*'],
  globIgnores: ['**/*.pdf', '**/*.md', 'sw.js', 'offline-manifest.json'],
  maximumFileSizeToCacheInBytes: 20 * 1024 * 1024
}

const { manifestEntries, warnings } = await getManifest(config)
if (warnings.length) throw new Error(warnings.join('\n'))
if (!manifestEntries.some(({ url }) => url === 'index.html')) {
  throw new Error('Главная страница не попала в офлайн-копию')
}

const temp = mkdtempSync(path.join(tmpdir(), 'exam-sw-'))
let result
try {
  const swSrc = path.join(temp, 'sw.js')
  await build({
    entryPoints: [path.join(site, 'sw.js')],
    outfile: swSrc,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2020'
  })
  result = await injectManifest({ ...config, swSrc, swDest: path.join(dist, 'sw.js') })
} finally {
  rmSync(temp, { recursive: true, force: true })
}
if (result.warnings.length) throw new Error(result.warnings.join('\n'))
if (result.count !== manifestEntries.length) throw new Error('Список офлайн-файлов изменился во время сборки')

writeFileSync(path.join(dist, 'offline-manifest.json'), JSON.stringify(manifestEntries))
console.log(`Подготовлена офлайн-копия: ${manifestEntries.length} файлов, ${result.size} байт.`)

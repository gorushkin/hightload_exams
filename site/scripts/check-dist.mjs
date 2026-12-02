import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.resolve(siteDir, '../dist')
const catalog = JSON.parse(readFileSync(path.join(siteDir, '.generated/catalog.json'), 'utf8'))
const questions = catalog.blocks.flatMap((block) => block.questions)
const ready = questions.filter((question) => question.route)
const pages = [path.join(dist, 'index.html'), ...ready.map((question) => path.join(dist, `${question.route}.html`))]
const errors = []
const offlineManifest = JSON.parse(readFileSync(path.join(dist, 'offline-manifest.json'), 'utf8'))
const offlineUrls = new Set(offlineManifest.map(({ url }) => url))

if (!existsSync(path.join(dist, 'sw.js'))) errors.push('Service worker не создан')
for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!file.isFile()) continue
  const relative = path.relative(dist, path.join(file.parentPath, file.name)).split(path.sep).join('/')
  if (/\.pdf$/i.test(relative) || relative === 'sw.js' || relative === 'offline-manifest.json') {
    if (offlineUrls.has(relative)) errors.push(`Лишний файл в офлайн-копии: ${relative}`)
    continue
  }
  if (!offlineUrls.has(relative)) errors.push(`Файл не попал в офлайн-копию: ${relative}`)
}
for (const { url, revision } of offlineManifest) {
  if (!revision) errors.push(`Нет ревизии для ${url}`)
  if (!existsSync(path.join(dist, url))) errors.push(`В офлайн-копии отсутствует ${url}`)
}

if (questions.length !== 22) errors.push(`Ожидалось 22 вопроса, найдено ${questions.length}`)

for (const page of pages) {
  const relativePage = path.relative(dist, page).split(path.sep).join('/')
  if (!offlineUrls.has(relativePage)) errors.push(`Страница не попала в офлайн-копию: ${relativePage}`)
  if (!existsSync(page)) {
    errors.push(`Страница не создана: ${path.relative(dist, page)}`)
    continue
  }
  const html = readFileSync(page, 'utf8')
  for (const match of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    const url = new URL(match[1], 'https://exam.example')
    const relative = decodeURIComponent(url.pathname).replace(/^\//, '')
    const target = path.join(dist, relative || 'index.html', relative.endsWith('/') ? 'index.html' : '')
    if (!existsSync(target)) errors.push(`${path.relative(dist, page)}: отсутствует ${match[1]}`)
  }
}

const actualPages = readdirSync(path.join(dist, 'exams'), { recursive: true })
  .filter((name) => name.endsWith('.html')).length
if (actualPages !== ready.length) errors.push(`Ожидалось ${ready.length} страниц билетов, найдено ${actualPages}`)

if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`Проверено ${ready.length} страниц билетов и локальные ссылки в опубликованном сайте.`)
}

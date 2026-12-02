import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultRoot = path.resolve(scriptDir, '../..')
const imageExtensions = new Set(['.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif'])

export function parseQuestions(source) {
  const blocks = []
  let block

  for (const line of source.split(/\r?\n/)) {
    const heading = line.match(/^\s*\*\*Блок (\d+)\\?\.\s+(.+?)\*\*\s*$/)
    if (heading) {
      block = { number: Number(heading[1]), title: heading[2], questions: [] }
      blocks.push(block)
      continue
    }

    const question = line.match(/^\s*(\d+)\.\s+(.+?)\s*$/)
    if (question && block) {
      block.questions.push({ number: Number(question[1]), text: question[2], block: block.number })
    }
  }

  const numbers = blocks.flatMap((item) => item.questions.map((question) => question.number))
  if (blocks.length !== 4 || numbers.length !== 22 || numbers.some((number, index) => number !== index + 1)) {
    throw new Error('В списке экзамена ожидаются четыре блока и вопросы 1–22 по порядку')
  }
  return blocks
}

function safeRelative(root, file) {
  const relative = path.relative(root, file)
  if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
    throw new Error(`Путь вне репозитория: ${file}`)
  }
  return relative
}

function copyInto(source, target) {
  mkdirSync(path.dirname(target), { recursive: true })
  copyFileSync(source, target)
}

function findAnswers(root, blocks) {
  const questions = new Map(blocks.flatMap((block) => block.questions.map((question) => [question.number, question])))
  const answers = new Map()

  for (let blockNumber = 1; blockNumber <= 4; blockNumber++) {
    const dir = path.join(root, 'exams', `block-${blockNumber}`)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.md'))) {
      const match = name.match(/^(\d+)-.+\.md$/)
      if (!match) throw new Error(`Неожиданное имя билета: ${path.join(dir, name)}`)
      const number = Number(match[1])
      if (!questions.has(number) || questions.get(number).block !== blockNumber) {
        throw new Error(`Билет ${name} не соответствует блоку ${blockNumber} или списку вопросов`)
      }
      if (answers.has(number)) throw new Error(`Два ответа для билета ${number}`)
      answers.set(number, path.join(dir, name))
    }
  }
  return answers
}

function shortTitle(text) {
  const plain = text.replace(/\\([+_.>])/g, '$1')
  const firstSentence = plain.split(/[?.!]/, 1)[0].trim()
  return firstSentence.length > 58 ? `${firstSentence.slice(0, 57).trimEnd()}…` : firstSentence
}

function renderIndex(blocks) {
  const lines = [
    '# Экзаменационные билеты',
    '',
    'Вопросы к устному экзамену по высоконагруженным и распределённым системам. Готовые ответы открываются по ссылке.',
    ''
  ]
  for (const block of blocks) {
    lines.push(`## Блок ${block.number}. ${block.title}`, '')
    for (const question of block.questions) {
      lines.push(question.route
        ? `- [${question.number}. ${question.text}](${question.route})`
        : `- **${question.number}.** ${question.text} **· Ответ готовится**`)
    }
    lines.push('')
  }
  return lines.join('\n')
}

function rewriteLinks(content, sourceFile, root, output, answers, questionNumbers, pdfFiles) {
  return content.replace(/(!?)\[([^\]]+)\]\(([^)\n]+)\)/g, (original, image, label, href) => {
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(href)) return original
    const [url, fragment = ''] = href.split('#', 2)
    const extension = path.extname(url).toLowerCase()
    const target = path.resolve(path.dirname(sourceFile), decodeURIComponent(url))
    safeRelative(root, target)

    if (extension === '.md') {
      const answerNumber = [...answers].find(([, file]) => file === target)?.[0]
      if (answerNumber !== undefined) return original
      const number = Number(path.basename(url).match(/^(\d+)-/)?.[1])
      if (questionNumbers.has(number) && !image) return `${label} (ответ готовится)`
      throw new Error(`${sourceFile}: неизвестная локальная страница ${href}`)
    }

    if (extension === '.pdf') {
      let pdf = target
      if (!existsSync(pdf)) {
        const candidates = pdfFiles.filter((file) => path.basename(file) === path.basename(target))
        if (candidates.length !== 1) throw new Error(`${sourceFile}: PDF ${href} не найден или неоднозначен`)
        pdf = candidates[0]
      }
      const relative = safeRelative(root, pdf).split(path.sep).join('/')
      copyInto(pdf, path.join(output, 'public', relative))
      return `[${label}](/${relative}${fragment ? `#${fragment}` : ''})`
    }

    if (imageExtensions.has(extension)) {
      if (!existsSync(target)) throw new Error(`${sourceFile}: изображение ${href} не найдено`)
      const relative = safeRelative(root, target)
      copyInto(target, path.join(output, relative))
      return original
    }

    throw new Error(`${sourceFile}: неподдерживаемая локальная ссылка ${href}`)
  })
}

function collectPdfs(root, dirName) {
  const dir = path.join(root, dirName)
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name)
    return entry.isDirectory() ? collectPdfs(root, path.relative(root, file)) :
      entry.name.toLowerCase().endsWith('.pdf') ? [file] : []
  })
}

export function prepare(root = defaultRoot, output = path.join(root, 'site/.generated')) {
  const blocks = parseQuestions(readFileSync(path.join(root, 'ITMO-DDIA-2026-MSE_MHS-Exam.md'), 'utf8'))
  const answers = findAnswers(root, blocks)
  const questionNumbers = new Set(blocks.flatMap((block) => block.questions.map((question) => question.number)))
  const pdfFiles = [...collectPdfs(root, 'lecture'), ...collectPdfs(root, 'seminar')]

  rmSync(output, { recursive: true, force: true })
  mkdirSync(output, { recursive: true })

  for (const block of blocks) {
    for (const question of block.questions) {
      const answer = answers.get(question.number)
      question.shortTitle = shortTitle(question.text)
      question.route = answer ? `/${safeRelative(root, answer).replace(/\.md$/, '').split(path.sep).join('/')}` : null
      if (!answer) continue
      const content = readFileSync(answer, 'utf8')
      const rewritten = rewriteLinks(content, answer, root, output, answers, questionNumbers, pdfFiles)
      const target = path.join(output, safeRelative(root, answer))
      mkdirSync(path.dirname(target), { recursive: true })
      writeFileSync(target, rewritten)
    }
  }

  writeFileSync(path.join(output, 'index.md'), renderIndex(blocks))
  writeFileSync(path.join(output, 'catalog.json'), JSON.stringify({ blocks }, null, 2))
  const ready = answers.size
  process.stdout.write(`Подготовлено ${ready} билетов из ${questionNumbers.size}; ожидают ответа ${questionNumbers.size - ready}.\n`)
  return { blocks, ready }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { prepare() } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

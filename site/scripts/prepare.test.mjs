import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { parseQuestions, prepare } from './prepare.mjs'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const questionSource = readFileSync(path.join(projectRoot, 'ITMO-DDIA-2026-MSE_MHS-Exam.md'), 'utf8')

function fixture(t) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'exam-site-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(path.join(root, 'ITMO-DDIA-2026-MSE_MHS-Exam.md'), questionSource)
  return root
}

function write(root, relative, content) {
  const file = path.join(root, relative)
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, content)
  return file
}

test('reads the original 22 questions in their four blocks', () => {
  const blocks = parseQuestions(questionSource)
  assert.deepEqual(blocks.map((block) => block.questions.length), [7, 6, 4, 5])
  assert.equal(blocks[0].questions[0].text, 'Что такое высоконагруженная система? Чем различаются latency, throughput, RPS/QPS и concurrency? Как они связаны между собой?')
  assert.ok(blocks[1].questions[1].text.includes('R \\+ W \\> N'))
})

test('generates only existing tickets and resolves local links without changing sources', (t) => {
  const root = fixture(t)
  const source = '# Билет 1\n\n[Билет 2](02-two.md)\n\n[Билет 18](../block-4/18-future.md)\n\n[Лекция](../../lecture-01/L1.Introduction.pdf)\n\n![Схема](images/chart.svg)\n'
  write(root, 'exams/block-1/01-one.md', source)
  write(root, 'exams/block-1/02-two.md', '# Билет 2\n')
  write(root, 'exams/block-1/images/chart.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')
  write(root, 'lecture/lecture-01/L1.Introduction.pdf', 'pdf fixture')

  const { ready } = prepare(root)
  assert.equal(ready, 2)
  assert.equal(readFileSync(path.join(root, 'exams/block-1/01-one.md'), 'utf8'), source)
  const generated = readFileSync(path.join(root, 'site/.generated/exams/block-1/01-one.md'), 'utf8')
  assert.match(generated, /\[Билет 2\]\(02-two\.md\)/)
  assert.match(generated, /Билет 18 \(ответ готовится\)/)
  assert.match(generated, /\[Лекция\]\(\/lecture\/lecture-01\/L1\.Introduction\.pdf\)/)
  assert.ok(existsSync(path.join(root, 'site/.generated/exams/block-1/images/chart.svg')))
  assert.ok(existsSync(path.join(root, 'site/.generated/public/lecture/lecture-01/L1.Introduction.pdf')))
  const catalog = JSON.parse(readFileSync(path.join(root, 'site/.generated/catalog.json'), 'utf8'))
  assert.equal(catalog.blocks[0].questions[0].route, '/exams/block-1/01-one')
  assert.equal(catalog.blocks[3].questions[0].route, null)
  const index = readFileSync(path.join(root, 'site/.generated/index.md'), 'utf8')
  assert.equal(index.split('\n').filter((line) => line.startsWith('- ')).length, 22)
  assert.match(index, /- \*\*22\.\*\* .*Ответ готовится/)

  write(root, 'exams/block-4/18-future.md', '# Билет 18')
  assert.equal(prepare(root).ready, 3)
  const updated = readFileSync(path.join(root, 'site/.generated/exams/block-1/01-one.md'), 'utf8')
  assert.match(updated, /\[Билет 18\]\(\.\.\/block-4\/18-future\.md\)/)
})

test('rejects duplicate or misplaced ticket numbers', (t) => {
  const root = fixture(t)
  write(root, 'exams/block-1/01-one.md', '# One')
  write(root, 'exams/block-1/01-other.md', '# Other')
  assert.throws(() => prepare(root), /Два ответа для билета 1/)
  rmSync(path.join(root, 'exams/block-1/01-other.md'))
  write(root, 'exams/block-2/02-wrong.md', '# Wrong')
  assert.throws(() => prepare(root), /не соответствует блоку 2/)
})

test('rejects a missing image with the source ticket in the error', (t) => {
  const root = fixture(t)
  write(root, 'exams/block-1/01-one.md', '![Схема](images/missing.svg)')
  assert.throws(() => prepare(root), /01-one\.md: изображение images\/missing\.svg не найдено/)
})

test('rejects ambiguous PDF fallback paths', (t) => {
  const root = fixture(t)
  write(root, 'exams/block-1/01-one.md', '[Лекция](../../old/Lecture.pdf)')
  write(root, 'lecture/lecture-01/Lecture.pdf', 'first')
  write(root, 'lecture/lecture-02/Lecture.pdf', 'second')
  assert.throws(() => prepare(root), /01-one\.md: PDF .* не найден или неоднозначен/)
})

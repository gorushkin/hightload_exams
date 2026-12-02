import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { prepare } from './prepare.mjs'
import { publishedTickets, ticketNeighbors } from '../.vitepress/theme/ticket-navigation.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

test('follows exam order across blocks and skips unpublished answers', (t) => {
  const fixture = mkdtempSync(path.join(os.tmpdir(), 'exam-navigation-'))
  t.after(() => rmSync(fixture, { recursive: true, force: true }))
  writeFileSync(path.join(fixture, 'ITMO-DDIA-2026-MSE_MHS-Exam.md'), readFileSync(path.join(root, 'ITMO-DDIA-2026-MSE_MHS-Exam.md')))
  for (const [block, number] of [[1, 7], [2, 8], [2, 10]]) {
    const dir = path.join(fixture, `exams/block-${block}`)
    mkdirSync(dir, { recursive: true })
    writeFileSync(path.join(dir, `${number}-ticket.md`), `# Билет ${number}`)
  }

  prepare(fixture)
  const catalog = JSON.parse(readFileSync(path.join(fixture, 'site/.generated/catalog.json')))
  const tickets = publishedTickets(catalog.blocks)
  assert.deepEqual(tickets.map((ticket) => ticket.number), [7, 8, 10])
  assert.equal(ticketNeighbors(tickets, tickets[0].route).next.number, 8)
  assert.equal(ticketNeighbors(tickets, tickets[1].route).next.number, 10)
})

test('handles list edges, HTML routes, and non-ticket pages', () => {
  const tickets = [
    { number: 1, title: 'Первый', route: '/exams/block-1/01-first' },
    { number: 22, title: 'Последний', route: '/exams/block-4/22-last' }
  ]
  assert.equal(ticketNeighbors(tickets, `${tickets[0].route}.html`).prev, null)
  assert.equal(ticketNeighbors(tickets, `${tickets[1].route}?q=1`).next, null)
  assert.equal(ticketNeighbors(tickets, '/'), null)
})

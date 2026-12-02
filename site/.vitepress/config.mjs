import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import { publishedTickets } from './theme/ticket-navigation.mjs'

const catalogPath = fileURLToPath(new URL('../.generated/catalog.json', import.meta.url))
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))

export default defineConfig({
  lang: 'ru-RU',
  title: 'Экзаменационные билеты DDIA',
  description: 'Подготовка к устному экзамену по высоконагруженным и распределённым системам',
  base: '/',
  srcDir: '.generated',
  outDir: '../dist',
  buildConcurrency: 1,
  markdown: { math: true },
  themeConfig: {
    ticketNavigation: publishedTickets(catalog.blocks),
    nav: [{ text: 'Все билеты', link: '/' }],
    sidebar: catalog.blocks.map((block) => ({
      text: `Блок ${block.number}. ${block.title}`,
      collapsed: false,
      items: block.questions.map((question) => ({
        text: `${question.number}. ${question.shortTitle}${question.route ? '' : ' · готовится'}`,
        ...(question.route ? { link: question.route } : {})
      }))
    })),
    outline: { label: 'На этой странице', level: [2, 3] },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: 'Поиск', buttonAriaLabel: 'Поиск' },
          modal: {
            displayDetails: 'Показать подробности',
            resetButtonTitle: 'Очистить запрос',
            backButtonTitle: 'Закрыть поиск',
            noResultsText: 'Ничего не найдено',
            footer: {
              selectText: 'выбрать',
              navigateText: 'перейти',
              closeText: 'закрыть'
            }
          }
        }
      }
    },
    docFooter: { prev: 'Предыдущий билет', next: 'Следующий билет' },
    skipToContentLabel: 'Перейти к содержимому',
    returnToTopLabel: 'Наверх',
    darkModeSwitchLabel: 'Тема',
    lightModeSwitchTitle: 'Светлая тема',
    darkModeSwitchTitle: 'Тёмная тема',
    sidebarMenuLabel: 'Билеты'
  }
})

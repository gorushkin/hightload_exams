import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import TicketNavigation from './TicketNavigation.vue'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'doc-before': () => h(TicketNavigation)
  })
}

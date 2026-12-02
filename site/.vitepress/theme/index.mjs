import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import TicketNavigation from './TicketNavigation.vue'
import OfflineStatus from './OfflineStatus.vue'

export default {
  extends: DefaultTheme,
  Layout: () => h(DefaultTheme.Layout, null, {
    'doc-before': () => h(TicketNavigation),
    'layout-bottom': () => h(OfflineStatus)
  })
}

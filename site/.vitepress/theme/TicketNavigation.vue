<script setup>
import { useData, useRoute, withBase } from 'vitepress'
import { computed } from 'vue'
import { ticketNeighbors } from './ticket-navigation.mjs'

const { theme } = useData()
const route = useRoute()
const neighbors = computed(() => ticketNeighbors(theme.value.ticketNavigation ?? [], route.path))

function href(ticket) {
  return withBase(`${ticket.route}.html`)
}
</script>

<template>
  <nav v-if="neighbors" class="ticket-navigation" aria-label="Переход между билетами">
    <a
      v-if="neighbors.prev"
      class="ticket-navigation__link ticket-navigation__link--prev"
      :href="href(neighbors.prev)"
      :aria-label="`Предыдущий билет: ${neighbors.prev.number}. ${neighbors.prev.title}`"
    >
      <span class="ticket-navigation__arrow" aria-hidden="true">←</span>
      <span class="ticket-navigation__text">Предыдущий <span class="ticket-navigation__number">№{{ neighbors.prev.number }}</span></span>
    </a>
    <span v-else class="ticket-navigation__link ticket-navigation__link--disabled" aria-hidden="true">
      <span class="ticket-navigation__arrow">←</span>
      <span class="ticket-navigation__text">Предыдущий</span>
    </span>

    <span class="ticket-navigation__current">Билет №{{ neighbors.current.number }}</span>

    <a
      v-if="neighbors.next"
      class="ticket-navigation__link ticket-navigation__link--next"
      :href="href(neighbors.next)"
      :aria-label="`Следующий билет: ${neighbors.next.number}. ${neighbors.next.title}`"
    >
      <span class="ticket-navigation__text">Следующий <span class="ticket-navigation__number">№{{ neighbors.next.number }}</span></span>
      <span class="ticket-navigation__arrow" aria-hidden="true">→</span>
    </a>
    <span v-else class="ticket-navigation__link ticket-navigation__link--next ticket-navigation__link--disabled" aria-hidden="true">
      <span class="ticket-navigation__text">Следующий</span>
      <span class="ticket-navigation__arrow">→</span>
    </span>
  </nav>
</template>

<style scoped>
.ticket-navigation {
  position: sticky;
  top: 48px;
  z-index: 10;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 56px;
  margin: -8px 0 24px;
  padding: 6px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
  box-shadow: var(--vp-shadow-1);
}

.ticket-navigation__link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 44px;
  padding: 6px 8px;
  border-radius: 8px;
  color: var(--vp-c-brand-1);
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
}

.ticket-navigation__link:hover,
.ticket-navigation__link:focus-visible {
  background: var(--vp-c-bg-soft);
}

.ticket-navigation__link:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.ticket-navigation__link--next {
  justify-self: end;
  text-align: right;
}

.ticket-navigation__link--disabled {
  color: var(--vp-c-text-3);
  cursor: default;
}

.ticket-navigation__current {
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.ticket-navigation__arrow {
  font-size: 20px;
  line-height: 1;
}

@media (min-width: 960px) {
  .ticket-navigation {
    top: calc(var(--vp-nav-height) + 48px);
  }
}

@media (min-width: 1280px) {
  .ticket-navigation {
    top: var(--vp-nav-height);
  }
}

@media (max-width: 639px) {
  .ticket-navigation {
    gap: 2px;
    padding: 4px;
  }

  .ticket-navigation__link {
    gap: 4px;
    padding: 6px;
    font-size: 12px;
  }

  .ticket-navigation__number {
    display: none;
  }

  .ticket-navigation__current {
    font-size: 12px;
  }
}
</style>

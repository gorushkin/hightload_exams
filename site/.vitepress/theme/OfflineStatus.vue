<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const visible = ref(false)
const state = ref('loading')
const notice = ref('')
const checking = ref(false)
const updateReady = ref(false)
let registration
let reloading = false
let listening = false

function send(worker, type) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => reject(new Error('Нет ответа от офлайн-копии')), 15000)
    channel.port1.onmessage = ({ data }) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(data)
    }
    worker.postMessage({ type }, [channel.port2])
  })
}

async function inspect(worker = registration?.active) {
  if (!worker) return
  try {
    const result = await send(worker, 'OFFLINE_STATUS')
    state.value = result.ready ? 'ready' : 'error'
  } catch {
    state.value = 'error'
  }
}

function watchInstalling(worker) {
  if (!worker) return
  state.value = navigator.serviceWorker.controller ? state.value : 'loading'
  worker.addEventListener('statechange', async () => {
    if (worker.state === 'installed' && registration.waiting && navigator.serviceWorker.controller) {
      updateReady.value = true
      notice.value = 'Обновление готово'
      checking.value = false
    } else if (worker.state === 'activated') {
      await inspect(worker)
    } else if (worker.state === 'redundant') {
      if (!navigator.serviceWorker.controller) state.value = 'error'
      notice.value = 'Не удалось загрузить обновление'
      checking.value = false
    }
  })
}

function onControllerChange() {
  if (reloading) location.reload()
  else inspect(navigator.serviceWorker.controller)
}

async function start() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  visible.value = true
  if (!listening) {
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)
    listening = true
  }
  try {
    registration = await navigator.serviceWorker.register('/sw.js')
    registration.addEventListener('updatefound', () => watchInstalling(registration.installing))
    if (registration.installing) watchInstalling(registration.installing)
    if (registration.waiting && navigator.serviceWorker.controller) updateReady.value = true
    if (registration.active) await inspect()
  } catch {
    state.value = 'error'
  }
}

async function retry() {
  state.value = 'loading'
  notice.value = ''
  try {
    if (registration?.active) {
      const result = await send(registration.active, 'REPAIR_OFFLINE')
      state.value = result.ready ? 'ready' : 'error'
    } else {
      await registration?.unregister()
      registration = undefined
      await start()
    }
  } catch {
    state.value = 'error'
  }
}

async function checkUpdates() {
  if (!registration || checking.value) return
  checking.value = true
  notice.value = 'Проверяем обновления…'
  if (!navigator.onLine) {
    notice.value = 'Нет сети: проверить обновления не удалось'
    checking.value = false
    return
  }
  try {
    const probe = await fetch('/sw.js', { cache: 'no-store' })
    if (!probe.ok) throw new Error('Нет доступа к новой версии')
    if (registration.waiting) {
      updateReady.value = true
      notice.value = 'Обновление готово'
      return
    }
    let found = false
    const onFound = () => { found = true }
    registration.addEventListener('updatefound', onFound)
    try { await registration.update() } finally { registration.removeEventListener('updatefound', onFound) }
    if (registration.waiting) {
      updateReady.value = true
      notice.value = 'Обновление готово'
    } else if (found || registration.installing) {
      notice.value = 'Загружаем обновление…'
    } else {
      notice.value = 'У вас актуальная версия'
    }
  } catch {
    notice.value = 'Не удалось проверить обновления'
  } finally {
    checking.value = false
  }
}

function applyUpdate() {
  if (!registration?.waiting) return
  reloading = true
  registration.waiting.postMessage({ type: 'SKIP_WAITING' })
}

onMounted(start)
onUnmounted(() => navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange))
</script>

<template>
  <aside v-if="visible" class="offline-status" aria-label="Офлайн-режим">
    <span role="status" aria-live="polite">
      <template v-if="state === 'loading'">Загрузка для офлайна…</template>
      <template v-else-if="state === 'ready'">Доступно офлайн</template>
      <template v-else>Загружено не полностью</template>
      <span v-if="notice"> · {{ notice }}</span>
    </span>
    <div class="offline-status__actions">
      <button v-if="state === 'error'" type="button" @click="retry">Повторить загрузку</button>
      <button v-if="updateReady" type="button" @click="applyUpdate">Обновление готово — перезагрузить</button>
      <button type="button" :disabled="checking" @click="checkUpdates">Проверить обновления</button>
    </div>
  </aside>
</template>

<style scoped>
.offline-status {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 100;
  max-width: min(440px, calc(100vw - 32px));
  padding: 12px 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
  box-shadow: var(--vp-shadow-3);
  color: var(--vp-c-text-1);
  font-size: 13px;
}
.offline-status__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
button {
  min-height: 36px;
  padding: 6px 10px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
  font-weight: 600;
}
button:hover { background: var(--vp-c-bg-mute); }
button:focus-visible { outline: 2px solid var(--vp-c-brand-1); }
button:disabled { opacity: 0.6; cursor: wait; }
</style>

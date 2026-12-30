<!-- 3D city for the login page. Loads Three.js only on screens that show it, otherwise or without WebGL the flat map stays. -->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import CityMap from './CityMap.vue'
import type { CityScene } from '../cityScene.ts'
import { dark } from '../theme.ts'

const props = defineProps<{ signup: boolean; busy: boolean; failed: boolean }>()
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const state = ref<'loading' | 'ready' | 'fallback'>('loading')
let scene: CityScene | undefined
let closed = false
const wide = matchMedia('(min-width: 1024px)') // the panel is hidden below Tailwind's lg

async function load() {
  if (!wide.matches || scene) return
  wide.removeEventListener('change', start)
  try {
    const { createCityScene } = await import('../cityScene.ts')
    if (closed || !canvas.value) return
    scene = createCityScene(canvas.value, { still: matchMedia('(prefers-reduced-motion: reduce)').matches })
    scene.set({ dark: dark.value, ...props })
    state.value = 'ready'
  } catch (e) {
    console.warn('3D scene is unavailable, showing the flat map', e)
    state.value = 'fallback'
  }
}
const start = () => void load()
onMounted(() => {
  wide.addEventListener('change', start)
  start()
})
watch(
  () => ({ dark: dark.value, ...props }),
  (now) => scene?.set(now),
)
onBeforeUnmount(() => {
  closed = true
  wide.removeEventListener('change', start)
  scene?.dispose()
})
</script>

<template>
  <div aria-hidden="true" :data-scene="state">
    <CityMap v-if="state === 'fallback'" class="size-full" />
    <canvas
      v-else
      ref="canvas"
      class="block size-full transition-opacity duration-700"
      :class="state === 'ready' ? 'opacity-100' : 'opacity-0'"
    />
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createGreenhouseScene } from '../../modules/simulation/renderer/createGreenhouseScene'

const props = defineProps(['snapshot', 'greenhouseConfig'])
const emit = defineEmits(['ready', 'error', 'select'])
const host = ref()
const stage = ref()
let scene, observer

function mountScene() {
  scene?.dispose()
  scene = undefined
  try {
    scene = createGreenhouseScene(host.value, props.greenhouseConfig)
    scene.updateSnapshot(props.snapshot)
    scene.resetView()
    scene.onSelect = id => emit('select', id)
    emit('select', null)
    emit('ready')
  } catch (error) { emit('error', error) }
}
async function fullscreen() {
  try {
    if (document.fullscreenElement === stage.value) await document.exitFullscreen()
    else await stage.value.requestFullscreen()
  } catch (error) { emit('error', error) }
}
onMounted(() => {
  mountScene()
  observer = new ResizeObserver(() => scene?.resize())
  observer.observe(host.value)
})
watch(() => props.greenhouseConfig, mountScene)
watch(() => props.snapshot, snapshot => {
  try { scene?.updateSnapshot(snapshot) } catch (error) { emit('error', error) }
})
onBeforeUnmount(() => { observer?.disconnect(); scene?.dispose() })
</script>

<template>
  <div ref="stage" class="viewport">
    <div ref="host" class="canvas-host" aria-label="交互式温室模型"></div>
    <div class="tools">
      <button @click="scene?.resetView()">恢复视角</button>
      <button @click="fullscreen">全屏切换</button>
    </div>
    <small>拖动旋转 · 滚轮缩放 · 右键平移 · 点击选株</small>
  </div>
</template>

<style scoped>
.viewport { position:relative; overflow:hidden; border-radius:8px; background:#081c30; }
.canvas-host { position:absolute; inset:0; }
.tools { position:absolute; right:10px; top:8px; }
small { position:absolute; bottom:9px; left:10px; pointer-events:none; color:#deedf7; text-shadow:0 1px 4px #000; }
</style>

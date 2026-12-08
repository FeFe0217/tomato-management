<script setup>
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import GreenhouseScene from '../components/simulation/GreenhouseScene.vue'
import EnvironmentPanel from '../components/simulation/EnvironmentPanel.vue'
import PopulationMetricsPanel from '../components/simulation/PopulationMetricsPanel.vue'
import SimulationToolbar from '../components/simulation/SimulationToolbar.vue'
import sceneDefaults from '../modules/simulation/config/greenhouse-scene.json'
import { demoSnapshots } from '../modules/simulation/renderer/demoSnapshots'
import { useSimulationTimeline } from '../components/simulation/useSimulationTimeline.js'
import { evaluateObservationRows } from '../modules/simulation/data/evaluation.js'
import { downloadSimulationResult } from '../modules/simulation/browser/downloadSimulationResult.js'
import { initialFields, layoutFields, modelFields } from '../components/simulation/configFields'

const defaults = import.meta.glob('../modules/simulation/config/{initial-plant-state,greenhouse-layout,biological-parameters}.json', { eager: true, import: 'default' })
const config = name => defaults['../modules/simulation/config/' + name + '.json']
const modules = import.meta.glob('../modules/simulation/{data,engine}/**/*.js')
const files = Object.entries(modules)
const engineAvailable = files.some(([path]) => path.endsWith('/createSimulationEngine.js'))
const initial = ref(structuredClone(config('initial-plant-state') ?? { organDryMassG: {} }))
initial.value.organDryMassG ??= {}
const layout = ref(structuredClone(config('greenhouse-layout') ?? {
  plantCount: 12, rowCount: 3, plantSpacingCm: 90, rowSpacingCm: 120, originCm: { x: 150, y: 0, z: 150 },
}))
const model = ref(structuredClone(config('biological-parameters') ?? null))
const dimensions = ref({ ...sceneDefaults })
const sceneConfig = shallowRef(sceneDefaults)
const csv = ref({ environment: {}, observation: {} })
const timeline = useSimulationTimeline(demoSnapshots[0], demoSnapshots.at(-1).dayIndex)
const { history, snapshot, latest, totalDays, completedDays, selectedDay, progress } = timeline
const status = ref('ready')
const statusLabels = { ready: '就绪', running: '播放中', paused: '已暂停', completed: '已结束' }
const notice = ref('')
const initializing = ref(false)
const selection = ref(null)
const selectedPlant = computed(() => snapshot.value.plants.find(p => p.plantId === selection.value))
const run = shallowRef(null)
const comparison = shallowRef(null)
const comparisonContext = shallowRef(null)
let contextUpload = 0
const comparisonIndex = ref(0)
const selectedComparison = computed(() => comparison.value?.[comparisonIndex.value])
const comparisonStatus = computed(() => comparison.value === null ? '尚未校验' : comparison.value.length ? '校验已完成' : '没有可对比的记录')
let controller, timer, disposed = false

function readField(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object)
}
function writeField(object, path, raw, type) {
  const keys = path.split('.')
  const key = keys.pop()
  const target = keys.reduce((value, part) => value[part] ??= {}, object)
  if (type === 'date') target[key] = raw || null
  else target[key] = raw === '' ? null : Number(raw)
}
function copy(value) {
  return JSON.parse(JSON.stringify(value))
}
async function findApi(name) {
  const ordered = [...files].sort(([a], [b]) => Number(b.endsWith('/' + name + '.js')) - Number(a.endsWith('/' + name + '.js')))
  for (const [path, load] of ordered) {
    const module = await load()
    if (typeof module[name] === 'function') return module[name]
    if (path.endsWith('/' + name + '.js') && typeof module.default === 'function') return module.default
  }
}
const errorLabels = {
  MISSING_DATE: '日期有缺失', INVALID_ENVIRONMENT_DATE: '请检查环境日期是否连续，且从初始日期的下一天开始',
  DUPLICATE_DATE: '存在重复日期', INVALID_DATE: '日期格式无效', INVALID_NUMBER: '存在缺失或无效数值',
  INVALID_CSV_HEADER: 'CSV 列名与模板不符', INVALID_INITIAL_STATE: '请检查初始植株配置',
  INVALID_PLANTING_LAYOUT: '请检查种植布局', INVALID_MODEL_PARAMETERS: '请检查生物学参数',
}
function message(error, fallback) {
  const description = errorLabels[error?.code] ?? fallback
  return error?.rowNumber ? '第 ' + error.rowNumber + ' 行 · ' + description : description
}
async function upload(event, key) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  const entry = { name: file.name, status: '正在校验' }
  csv.value[key] = entry
  const state = csv.value[key]
  if (key === 'observation') { comparison.value = null; comparisonContext.value = null; contextUpload++ }
  try {
    const parse = await findApi(key === 'environment' ? 'parseEnvironmentCsv' : 'parseObservationCsv')
    if (!parse) { state.status = '暂无法校验此文件'; return }
    const records = await parse(file)
    if (!records.length) { state.status = '文件没有数据记录'; return }
    state.records = records
    state.status = '校验通过'
  } catch (error) {
    state.status = message(error, '文件校验失败，请检查格式与内容')
  }
}
function applyDimensions() {
  const { widthM, lengthM } = dimensions.value
  if (![widthM, lengthM].every(value => Number.isFinite(value) && value > 0)) {
    notice.value = '请输入大于零的温室长宽'
    return
  }
  sceneConfig.value = { ...dimensions.value }
  notice.value = ''
}
async function loadSyntheticExperiment() {
  initializing.value = true
  try {
    const root = import.meta.env.BASE_URL + 'demo-data/'
    const [weather, plant, placement] = await Promise.all(
      ['synthetic-environment-30d.csv', 'synthetic-initial-plant.json', 'synthetic-planting-layout.json'].map(async name => {
        const response = await fetch(root + name)
        if (!response.ok) throw new Error('Cannot load synthetic experiment')
        return response
      }),
    )
    const parse = await findApi('parseEnvironmentCsv')
    const [records, initialPlant, plantingLayout] = await Promise.all([
      parse(weather), plant.json(), placement.json(),
    ])
    if (disposed) return
    initial.value = initialPlant
    layout.value = plantingLayout
    model.value = structuredClone(config('biological-parameters'))
    csv.value.environment = { name: 'synthetic-environment-30d.csv', status: '已校验 · 合成数据', records, dataKind: 'synthetic' }
    await initialize()
  } catch {
    if (!disposed) notice.value = '无法加载 30 天合成实验'
  } finally {
    initializing.value = false
  }
}
async function initialize() {
  notice.value = ''
  if (!engineAvailable) { notice.value = '正式仿真暂不可用，可继续查看演示'; return }
  if (!csv.value.environment.records?.length) { notice.value = '请先导入并校验环境 CSV'; return }
  if (!model.value) { notice.value = '请等待模型参数配置'; return }
  if (initialFields.some(([key]) => readField(initial.value, key) == null)) {
    notice.value = '请补齐初始植株状态'
    return
  }
  initializing.value = true
  try {
    const createEngine = await findApi('createSimulationEngine')
    const createController = await findApi('createSimulationController')
    if (!createEngine || !createController) { notice.value = '正式仿真暂不可用'; return }
    const inputs = copy({ initialPlantState: initial.value, plantingLayout: layout.value, biologicalParameters: model.value, environmentSeries: csv.value.environment.records })
    const engine = createEngine({ ...inputs, modelConfig: { biologicalParameters: inputs.biologicalParameters } })
    const first = engine.initialize()
    if (disposed) return
    let active = false
    const nextController = createController({
      engine, intervalMs: 500,
      onSnapshot(next) {
        if (!active) return
        timeline.acceptSnapshot(next)
        comparison.value = null
      },
      onStatusChange(next) { if (active) status.value = next },
      onError(error) { if (active) notice.value = message(error, '仿真运行失败，请检查输入配置') },
    })
    clearInterval(timer)
    controller?.dispose()
    controller = nextController
    active = true
    comparisonContext.value = null
    contextUpload++
    run.value = { ...inputs, dataKind: csv.value.environment.dataKind ?? 'user-supplied' }
    timeline.initialize(first, inputs.environmentSeries.length)
    status.value = controller.getStatus()
    comparison.value = null
    selection.value = null
  } catch (error) {
    notice.value = message(error, '无法初始化，请检查初始状态、布局、环境日期和模型参数')
  } finally { initializing.value = false }
}
function browseDay(event) {
  if (status.value !== 'running') timeline.selectDay(Number(event.target.value))
  event.target.value = selectedDay.value
}
function advanceDemo() {
  timeline.acceptSnapshot(demoSnapshots[completedDays.value + 1])
  if (completedDays.value === totalDays.value) {
    clearInterval(timer)
    status.value = 'completed'
  }
}
function control(action) {
  if (action === 'start' && status.value === 'running') return
  if (['start', 'step'].includes(action) && completedDays.value >= totalDays.value) return
  if (controller) {
    try {
      if (action === 'start') timeline.selectDay(completedDays.value)
      controller[action]()
    } catch (error) { notice.value = message(error, '无法执行仿真操作') }
    return
  }
  clearInterval(timer)
  if (action === 'reset') { timeline.acceptSnapshot(demoSnapshots[0]); status.value = 'ready' }
  if (action === 'pause') status.value = 'paused'
  if (action === 'step') { status.value = 'paused'; advanceDemo() }
  if (action === 'start') {
    timeline.selectDay(completedDays.value)
    status.value = 'running'
    timer = setInterval(advanceDemo, 800)
  }
}
async function uploadComparisonContext(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  const request = ++contextUpload
  comparisonContext.value = null
  comparison.value = null
  try {
    const context = JSON.parse(await file.text())
    if (!disposed && request === contextUpload) {
      comparisonContext.value = context
      notice.value = ''
    }
  } catch {
    if (!disposed && request === contextUpload) notice.value = '比较上下文必须是有效的 JSON 文件。'
  }
}
function compare() {
  comparison.value = null
  try {
    comparison.value = evaluateObservationRows(csv.value.observation.records, {
      dataKind: run.value?.dataKind, history: history.value,
    }, comparisonContext.value)
    comparisonIndex.value = 0
    notice.value = ''
  } catch (error) {
    notice.value = error.message
  }
}
async function exportResult(format) {
  const inputs = run.value
  const snapshots = history.value
  if (!inputs) return
  try {
    const fn = await findApi(format === 'csv' ? 'exportMetricsCsv' : 'exportSimulationJson')
    if (!fn) { notice.value = '结果下载暂不可用'; return }
    const { biologicalParameters } = inputs
    if (disposed) return
    const content = await fn(format === 'csv' ? snapshots : {
      schemaVersion: '1.0.0', ...inputs, modelId: biologicalParameters.modelId,
      modelVersion: biologicalParameters.modelVersion, history: snapshots,
    })
    if (!disposed) downloadSimulationResult(format, content, inputs.dataKind)
    notice.value = ''
  } catch { notice.value = '无法下载仿真结果' }
}
onBeforeUnmount(() => { disposed = true; clearInterval(timer); controller?.dispose() })
</script>

<template>
  <div class="simulation">
    <aside class="side" aria-label="植株与数据配置">
      <h2>植株与数据配置</h2>
      <details class="sim-card" open>
        <summary>初始植株状态</summary>
        <p>初始生长阶段 · 待配置</p>
        <div class="fields">
          <label v-for="[key, label, type] in initialFields" :key="key">
            {{ label }}
            <input :type="type || 'number'" :step="type === 'date' ? undefined : 'any'"
              :value="readField(initial, key) ?? ''" placeholder="待配置"
              @input="writeField(initial, key, $event.target.value, type)">
            <small v-if="type === 'date' && !initial.observationDate">待配置</small>
          </label>
        </div>
      </details>
      <details class="sim-card">
        <summary>种植布局</summary>
        <div class="fields">
          <label v-for="[key,label,step] in layoutFields" :key="key">
            {{ label }}<input :value="readField(layout,key) ?? ''" type="number" :step="step"
              @input="writeField(layout,key,$event.target.value)">
          </label>
          <label>温室长 · m<input v-model.number="dimensions.lengthM" type="number" min="0.1" step="any"></label>
          <label>温室宽 · m<input v-model.number="dimensions.widthM" type="number" min="0.1" step="any"></label>
        </div>
        <button @click="applyDimensions">应用场景尺寸</button>
      </details>
      <details v-for="[key,title] in [['environment','环境数据（必要）'],['observation','真实观测数据（可选）']]"
        :key="key" class="sim-card" :open="key === 'environment'">
        <summary>{{ title }}</summary>
        <p v-if="key === 'environment'">每日平均温度（℃）和 DLI（mol·m⁻²·day⁻¹）</p>
        <label class="upload">选择 CSV<input type="file" accept=".csv,text/csv" @change="upload($event,key)"></label>
        <a :href="'./demo-data/' + (key === 'environment' ? 'environment-sample.csv' : 'observation-template.csv')"
          download>{{ key === 'environment' ? '演示格式' : '下载模板' }}</a>
        <p>{{ csv[key].name || '尚未导入' }}</p>
        <p v-if="csv[key].status" role="status">{{ csv[key].status }}</p>
        <template v-if="csv[key].records">
          <p>{{ csv[key].records.length }} 条记录</p>
          <p v-if="key === 'environment'">{{ csv[key].records[0].date }} 至 {{ csv[key].records.at(-1).date }} · 无缺日</p>
          <p v-else>{{ comparisonStatus }}</p>
        </template>
      </details>
      <details class="sim-card">
        <summary>高级模型参数</summary>
        <p v-if="!model">待配置</p>
        <label v-for="[key,label] in model ? modelFields : []" :key="key" class="model-field">
          {{ label }}
          <input type="number" step="any" :value="readField(model,key) ?? ''" placeholder="待配置"
            @input="writeField(model,key,$event.target.value)">
          <small>{{ model.parameterSources?.[key]?.reference || '来源待配置' }} {{ model.parameterSources?.[key]?.note }}</small>
        </label>
      </details>
      <button class="primary" :disabled="initializing" @click="initialize">初始化正式仿真</button>
      <button :disabled="initializing" @click="loadSyntheticExperiment">运行准备 · 30 天合成数据</button>
    </aside>

    <section class="center sim-card" aria-label="温室三维场景">
      <div class="bar"><h2>温室三维场景</h2><span :class="{ demo: !run }">{{ run?.dataKind === 'synthetic' ? '合成仿真' : run ? '正式仿真' : '演示数据' }} · {{ statusLabels[status] }}</span></div>
      <GreenhouseScene class="stage" :snapshot="snapshot" :greenhouse-config="sceneConfig"
        @select="selection = $event" @error="notice = '三维场景无法显示，请检查浏览器的 WebGL 支持'"/>
      <div v-if="selectedPlant" class="selection">
        {{ selectedPlant.plantId }} · 株高 {{ selectedPlant.metrics.heightCm ?? '—' }} cm ·
        茎粗 {{ selectedPlant.metrics.stemDiameterMm ?? '—' }} mm · 叶面积 {{ selectedPlant.metrics.leafAreaCm2 ?? '—' }} cm² ·
        果实 {{ selectedPlant.metrics.fruitCount ?? '—' }}
      </div>
      <div class="controls">
        <div class="bar"><span>查看 {{ snapshot.date }} · 第 {{ snapshot.dayIndex }} 天</span>
          <select :value="selectedDay" @change="browseDay" aria-label="历史日期" :disabled="status === 'running'">
            <option v-for="entry in history" :key="entry.dayIndex" :value="entry.dayIndex">{{ entry.date }}</option>
          </select>
        </div>
        <div class="bar">
          <span>已完成 {{ completedDays }} / {{ totalDays }} 天 · {{ progress }}%</span>
          <span v-if="selectedDay !== completedDays">已计算至 {{ latest.date }}</span>
        </div>
        <input :value="selectedDay" @input="browseDay" type="range" aria-label="历史时间轴" min="0" :max="totalDays"
          :disabled="status === 'running' || completedDays === 0">
        <SimulationToolbar :status="status" @start="control('start')" @pause="control('pause')"
          @step="control('step')" @reset="control('reset')"/>
      </div>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    </section>

    <aside class="side" aria-label="仿真信息">
      <h2>仿真信息</h2>
      <div class="sim-card"><EnvironmentPanel :date="snapshot.date" :environment="snapshot.environment"/></div>
      <div class="sim-card"><PopulationMetricsPanel :metrics="snapshot.populationMetrics"/></div>
      <section class="sim-card">
        <h3>生长阶段</h3>
        <div v-for="label in ['营养生长','开花坐果','果实膨大']" :key="label" class="bar phase">
          <span>{{ label }}</span><span>暂无阶段数据</span>
        </div>
      </section>
      <section class="sim-card">
        <h3>模型校验</h3>
        <p>{{ csv.observation.records ? comparisonStatus : '尚未导入观测数据' }}</p>
        <label v-if="run && csv.observation.records" class="upload">选择比较上下文 JSON
          <input type="file" accept=".json,application/json" @change="uploadComparisonContext">
        </label>
        <button :disabled="!run || !csv.observation.records || status === 'running'" @click="compare">比较预测与实测</button>
        <template v-if="selectedComparison">
          <select v-model.number="comparisonIndex" aria-label="校验记录">
            <option v-for="(row,i) in comparison" :key="i" :value="i">{{ row.date }} · {{ row.plantId }}</option>
          </select>
          <p>{{ selectedComparison.matched ? '已匹配' : '未匹配' }}</p>
          <table v-if="selectedComparison.matched">
            <thead><tr><th>指标</th><th>预测</th><th>实测</th><th>误差</th></tr></thead>
            <tbody><tr v-for="(values,key) in selectedComparison.metrics" :key="key">
              <th>{{ { heightCm:'株高', stemDiameterMm:'茎粗', nodeCount:'节数', leafCount:'叶片数', leafAreaCm2:'叶面积', flowerCount:'花数', fruitCount:'果数', fruitFreshMassG:'果实鲜重' }[key] || key }}</th>
              <td>{{ values.simulated ?? '—' }}</td><td>{{ values.observed ?? '—' }}</td><td>{{ values.absoluteError ?? '—' }}</td>
            </tr></tbody>
          </table>
        </template>
      </section>
      <div v-if="run" class="sim-card">
        <button @click="exportResult('csv')">下载指标 CSV</button>
        <button @click="exportResult('json')">下载完整 JSON</button>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.simulation { display:grid; grid-template-columns:minmax(0,21fr) minmax(0,56fr) minmax(0,23fr); gap:14px; height:calc(100dvh - 88px); min-height:510px; padding:12px; box-sizing:border-box; color:#d6ebfa; }
.side { min-width:0; overflow:auto; scrollbar-width:thin; scrollbar-color:#356480 transparent; padding:2px 4px 4px 0; }
h2 { margin:0 0 12px; font-size:16px; color:#8cecff; }
.sim-card { background:#10253dd9; border:1px solid #245271; border-radius:12px; padding:12px; margin:0 0 10px; box-shadow:0 3px 18px #020a1840; min-width:0; overflow-wrap:anywhere; }
.center { display:grid; grid-template-rows:auto minmax(0,1fr) auto auto auto; min-height:0; margin:0; gap:8px; }
.center h2 { margin:0; }
.stage { min-height:0; }
.bar { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:13px; }
.demo { color:#ffd589; }
summary { cursor:pointer; color:#91e9ff; font-size:14px; font-weight:600; }
.fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
label, p, table, small, .selection { font-size:12px; }
label { display:block; margin-top:8px; }
p { margin:7px 0; }
small { display:block; color:#9ebacf; }
:deep(h3) { margin:0 0 8px; font-size:14px; color:#8cecff; }
input, select, :deep(button), .upload { font:inherit; color:#ddf4ff; color-scheme:dark; background:#0a1b2e; border:1px solid #326482; border-radius:6px; padding:6px; max-width:100%; }
.fields input, .model-field input { display:block; width:100%; margin-top:4px; box-sizing:border-box; }
:deep(button), .upload { cursor:pointer; margin:2px 4px 2px 0; font-size:12px; }
:deep(button:disabled) { opacity:.45; cursor:default; }
.primary { background:#17445f; }
.upload { display:inline-block; position:relative; }
.upload:focus-within { outline:2px solid cyan; }
.upload input { position:absolute; inset:0; opacity:0; width:100%; cursor:pointer; }
a { color:#8cecff; font-size:12px; margin-left:5px; }
.controls input[type=range] { width:100%; padding:0; accent-color:#66deee; }
.notice { color:#ffd589; margin:0; }
.phase { margin:8px 0; }
.phase span:last-child { color:#9ebacf; font-size:12px; }
table { width:100%; border-collapse:collapse; }
th, td { text-align:left; padding:4px; border-bottom:1px solid #245271; }
@media(max-width:1000px) { .simulation { grid-template-columns:minmax(170px,23fr) minmax(0,52fr) minmax(160px,25fr); gap:8px; } .fields { grid-template-columns:1fr; } }
@media(max-width:720px) { .simulation { height:auto; grid-template-columns:1fr; } .center { grid-row:1; height:530px; } .fields { grid-template-columns:repeat(2,minmax(0,1fr)); } }
</style>

import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { parseEnvironmentCsv } from '../src/modules/simulation/data/index.js'
import { createSimulationEngine } from '../src/modules/simulation/engine/createSimulationEngine.js'
import { createSimulationController } from '../src/modules/simulation/engine/createSimulationController.js'
import { useSimulationTimeline } from '../src/components/simulation/useSimulationTimeline.js'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const initialPlantState = JSON.parse(await read('public/demo-data/synthetic-initial-plant.json'))
const plantingLayout = JSON.parse(await read('public/demo-data/synthetic-planting-layout.json'))
const biologicalParameters = JSON.parse(await read('src/modules/simulation/config/biological-parameters.json'))
const sample = await read('public/demo-data/synthetic-environment-30d.csv')

async function setup(days) {
  const csv = days === 30 ? sample : [
    'date,mean_temp_c,dli_mol_m2_day',
    ...Array.from({ length: days }, (_, i) => (
      new Date(Date.UTC(2026, 3, i + 1)).toISOString().slice(0, 10) + ',23,16'
    )),
  ].join('\n')
  const environmentSeries = await parseEnvironmentCsv({ text: async () => csv })
  const engine = createSimulationEngine({
    modelConfig: { biologicalParameters }, environmentSeries, plantingLayout, initialPlantState,
  })
  const timeline = useSimulationTimeline(engine.initialize(), environmentSeries.length)
  const dates = []
  const controller = createSimulationController({
    engine,
    onSnapshot(snapshot) {
      dates.push(snapshot.dayIndex)
      timeline.acceptSnapshot(snapshot)
    },
  })
  return { engine, timeline, controller, dates }
}

for (const days of [30, 7, 45]) {
  test('fixed timeline for ' + days + ' valid environment records', async () => {
    const { timeline, controller, engine } = await setup(days)
    assert.equal(timeline.totalDays.value, days)
    assert.equal(timeline.progress.value, '0.0')
    for (let day = 1; day <= days; day++) {
      controller.step()
      assert.equal(timeline.totalDays.value, days)
      assert.equal(timeline.completedDays.value, day)
      if (days === 30 && day === 10) assert.equal(timeline.progress.value, '33.3')
      if (days === 30 && day === 15) assert.equal(timeline.progress.value, '50.0')
    }
    assert.equal(timeline.progress.value, '100.0')
    assert.equal(controller.getStatus(), 'completed')
    controller.step()
    assert.equal(timeline.history.value.length, days + 1)
    assert.deepEqual(timeline.history.value, engine.getHistory())
    timeline.selectDay(0)
    assert.equal(timeline.snapshot.value.dayIndex, 0)
    assert.equal(timeline.latest.value.dayIndex, days)
    assert.equal(timeline.progress.value, '100.0')
    controller.reset()
    assert.equal(timeline.totalDays.value, days)
    assert.equal(timeline.completedDays.value, 0)
    assert.equal(timeline.selectedDay.value, 0)
    assert.equal(timeline.history.value.length, 1)
    controller.dispose()
  })
}

test('one timer, pause, bounded browsing, continuation, single step and natural stop', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const { timeline, controller, dates } = await setup(7)
  controller.start()
  controller.start()
  t.mock.timers.tick(500)
  assert.deepEqual(dates, [1])
  controller.pause()
  t.mock.timers.tick(2000)
  assert.deepEqual(dates, [1])
  timeline.selectDay(6)
  assert.equal(timeline.selectedDay.value, 1)
  timeline.selectDay(0)
  assert.equal(timeline.progress.value, '14.3')
  timeline.selectDay(timeline.completedDays.value)
  controller.start()
  t.mock.timers.tick(500)
  assert.deepEqual(dates, [1, 2])
  controller.step()
  assert.deepEqual(dates, [1, 2, 3])
  t.mock.timers.tick(500)
  assert.deepEqual(dates, [1, 2, 3])
  controller.start()
  t.mock.timers.tick(5000)
  assert.deepEqual(dates, [1, 2, 3, 4, 5, 6, 7])
  assert.equal(controller.getStatus(), 'completed')
  controller.reset()
  controller.start()
  controller.dispose()
  t.mock.timers.tick(500)
  assert.deepEqual(dates, [1, 2, 3, 4, 5, 6, 7, 0])
})

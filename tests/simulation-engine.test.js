import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSimulationEngine } from '../src/modules/simulation/engine/createSimulationEngine.js'
import { createSimulationController } from '../src/modules/simulation/engine/createSimulationController.js'

const biologicalParameters = JSON.parse(await readFile(new URL('../src/modules/simulation/config/biological-parameters.json', import.meta.url), 'utf8'))
function engine(light = 18, temp = 30, overrides = {}) {
  const environmentSeries = Array.from({ length: 15 }, (_, i) => ({
    date: '2026-04-' + String(i + 1).padStart(2, '0'), meanTempC: temp, dliMolM2Day: light,
  }))
  return createSimulationEngine({
    modelConfig: { biologicalParameters }, environmentSeries,
    plantingLayout: { plantCount: 3, rowCount: 2, rowSpacingCm: 100, plantSpacingCm: 40, originCm: { x: 0, y: 0, z: 0 } },
    initialPlantState: { observationDate: '2026-03-31', ageDays: 28, heightCm: 20, stemDiameterMm: 3,
      nodeCount: 4, leafCount: 4, totalLeafAreaCm2: 80, organDryMassG: { stem: 1, leaf: 80 / 240, fruit: 0, flower: 0 } },
    ...overrides,
  })
}
test('runs through the season, then resets reproducibly', () => {
  const e = engine()
  const first = e.initialize()
  for (let i = 0; i < 15; i++) e.step()
  const last = e.getSnapshot()
  assert.equal(last.dayIndex, 15)
  assert.ok(last.populationMetrics.totalFruitCount > 0)
  assert.ok(last.populationMetrics.estimatedYieldKg > 0)
  assert.throws(() => e.step(), { code: 'SIMULATION_COMPLETED' })
  assert.deepEqual(e.reset(), first)
  for (let i = 0; i < 15; i++) e.step()
  assert.deepEqual(e.getSnapshot(), last)
})
test('DLI influences leaf area and temperature influences node development', () => {
  assert.ok(engine().step().plants[0].metrics.leafAreaCm2 > engine(0).step().plants[0].metrics.leafAreaCm2)
  const cold = engine(18, 5)
  const warm = engine()
  for (let i = 0; i < 5; i++) { cold.step(); warm.step() }
  const countStems = e => e.getSnapshot().plants[0].organs.filter(organ => organ.organType === 'stem').length
  assert.ok(countStems(warm) > countStems(cold))
})
test('controller completes and resets', () => {
  const controller = createSimulationController({ engine: engine() })
  for (let i = 0; i < 15; i++) controller.step()
  assert.equal(controller.getStatus(), 'completed')
  assert.equal(controller.reset().dayIndex, 0)
  controller.dispose()
  assert.equal(controller.step(), undefined)
})

test('validates wrapped parameters and calendar dates before stepping', () => {
  assert.throws(() => engine(18, 30, { modelConfig: {} }).initialize(), { code: 'INVALID_MODEL_PARAMETERS' })
  const environmentSeries = [{ date: '2026-04-31', meanTempC: 20, dliMolM2Day: 10 }]
  assert.throws(() => engine(18, 30, { environmentSeries }).initialize(), {
    name: 'SimulationInputError', code: 'INVALID_DATE', field: 'date', rowNumber: 1,
  })
  assert.deepEqual(engine().step().environment, { meanTempC: 30, dliMolM2Day: 18 })
})

test('preserves measured geometry on a day without development or biomass', () => {
  const e = engine(0, 5)
  const initial = e.initialize()
  const next = e.step()
  assert.deepEqual(next.plants, initial.plants)
  assert.deepEqual(next.plants.map(plant => plant.basePositionCm), [
    { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 40 }, { x: 100, y: 0, z: 0 },
  ])
  next.plants[0].organs[0].geometry.radiusMm = 100
  assert.equal(e.getSnapshot().plants[0].organs[0].geometry.radiusMm, 1.5)
})

test('controller starts, pauses and stops on the final environment day', async () => {
  const e = engine(18, 30, {
    environmentSeries: [{ date: '2026-04-01', meanTempC: 25, dliMolM2Day: 16 }],
  })
  const statuses = []
  const snapshots = []
  const controller = createSimulationController({
    engine: e,
    intervalMs: 1,
    onStatusChange: status => statuses.push(status),
    onSnapshot: snapshot => snapshots.push(snapshot),
  })
  try {
    controller.start()
    controller.pause()
    assert.equal(e.getHistory().length, 0)
    controller.start()
    await new Promise(resolve => setTimeout(resolve, 20))
    assert.deepEqual(statuses, ['running', 'paused', 'running', 'completed'])
    assert.deepEqual(snapshots.map(snapshot => snapshot.dayIndex), [0, 1])
  } finally {
    controller.dispose()
  }
})

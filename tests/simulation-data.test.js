import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseEnvironmentCsv, parseObservationCsv, compareObservationData, exportMetricsCsv, exportSimulationJson } from '../src/modules/simulation/data/index.js'

const input = value => ({ text: async () => value })
test('reads the provided environment sample', async () => {
  const csv = await readFile(new URL('../public/demo-data/environment-sample.csv', import.meta.url), 'utf8')
  const rows = await parseEnvironmentCsv(input(csv))
  assert.deepEqual(rows[0], { date: '2026-04-01', meanTempC: 23.4, dliMolM2Day: 16.2 })
})
test('rejects missing environment dates', async () => {
  await assert.rejects(parseEnvironmentCsv(input('date,mean_temp_c,dli_mol_m2_day\n2026-04-01,23,16\n2026-04-03,23,16')), { code: 'MISSING_DATE' })
})
test('keeps missing and unmatched measurements and compares leaf area', async () => {
  const csv = 'date,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g\n2026-04-01,P001,,,,,80,,,\n2026-04-01,P002,,,,,,,,'
  const observations = await parseObservationCsv(input(csv))
  const history = [{ date: '2026-04-01', plants: [{ plantId: 'P001', metrics: { leafAreaCm2: 75 } }] }]
  const result = compareObservationData(observations, history)
  assert.equal(result[0].metrics.leafAreaCm2.absoluteError, 5)
  assert.equal(result[0].metrics.heightCm.absoluteError, null)
  assert.equal(result[1].matched, false)
})

test('compares eight fields and derives node count from snapshot organs', async () => {
  const header = 'date,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g'
  const observations = await parseObservationCsv(input(header + '\n2026-04-01,P001,2,2,2,2,2,2,2,2'))
  const plantMetrics = { heightCm: 1, stemDiameterMm: 1, leafCount: 1, leafAreaCm2: 1,
    flowerCount: 1, fruitCount: 1, fruitFreshMassG: 1 }
  const plant = { plantId: 'P001', metrics: plantMetrics, organs: [{ organType: 'stem' }] }
  const [result] = compareObservationData(observations, [{ date: '2026-04-01', plants: [plant] }])
  assert.equal(result.matched, true)
  assert.equal(Object.keys(result.metrics).length, 8)
  for (const metric of Object.values(result.metrics)) {
    assert.deepEqual(metric, { observed: 2, simulated: 1, absoluteError: 1 })
  }
})

test('exports the fixed CSV columns and reproducible JSON structure', () => {
  const history = [{ date: '2026-03-31', dayIndex: 0, environment: null,
    populationMetrics: { plantCount: 1, averageHeightCm: 12, averageLeafAreaCm2: 80,
      totalFruitCount: 0, estimatedYieldKg: 0 }, plants: [] }]
  assert.equal(exportMetricsCsv(history).split('\n')[1], '2026-03-31,0,,,1,12,80,0,0')
  const result = { biologicalParameters: { modelId: 'tomato-fspm-simplified', modelVersion: '1.0.0' },
    initialPlantState: { observationDate: '2026-03-31' }, plantingLayout: { plantCount: 1 },
    environmentSeries: [], history }
  assert.deepEqual(JSON.parse(exportSimulationJson(result)), {
    schemaVersion: '1.0.0', modelId: 'tomato-fspm-simplified', modelVersion: '1.0.0', ...result,
  })
})

test('observation CSV rejects fractional counts and control characters in IDs', async () => {
  const header = 'date,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g'
  await assert.rejects(parseObservationCsv(input(header + '\n2026-04-01,P001,,,1.5,,,,,')),
    { code: 'INVALID_NUMBER', field: 'node_count', rowNumber: 2 })
  await assert.rejects(parseObservationCsv(input(header + '\n2026-04-01,P00\t1,,,,,,,,')),
    { code: 'INVALID_INITIAL_STATE', field: 'plant_id', rowNumber: 2 })
})

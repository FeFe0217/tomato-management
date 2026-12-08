import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { promisify } from 'node:util'
import { checkMassBalance, runExperiment } from '../scripts/run-simulation-experiment.js'

const exec = promisify(execFile)
const inputs = {
  environment: 'public/demo-data/synthetic-environment-30d.csv',
  initial: 'public/demo-data/synthetic-initial-plant.json',
  parameters: 'src/modules/simulation/config/biological-parameters.json',
  layout: 'public/demo-data/synthetic-planting-layout.json',
  start: '2026-04-01', end: '2026-04-30', dataKind: 'synthetic',
}
const outputs = ['plant-metrics.csv', 'simulation-result.json', 'experiment-report.json']

async function temporaryDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'tomato-experiment-test-'))
  t.after(() => rm(directory, { recursive: true }))
  return directory
}

test('CLI runs a deterministic 30-day experiment and CSV agrees with all snapshots', async t => {
  const directory = await temporaryDirectory(t)
  const out = join(directory, 'first')
  const repeat = join(directory, 'repeat')
  const { dataKind, ...paths } = inputs
  const args = Object.entries({ ...paths, 'data-kind': dataKind, out })
    .flatMap(([key, value]) => ['--' + key, value])
  const { stdout } = await exec(process.execPath, ['scripts/run-simulation-experiment.js', ...args])
  const { diagnostics } = JSON.parse(stdout)
  assert.equal(diagnostics.simulatedDays, 30)
  assert.equal(diagnostics.snapshotsIncludingInitial, 31)
  assert.equal(diagnostics.plantRowsIncludingInitial, 186)
  assert.ok(diagnostics.maxDryMassResidualG < 1e-9)
  assert.ok(diagnostics.maxOrganDryMassResidualG < 1e-9)
  assert.equal(diagnostics.finiteOutputs, true)
  assert.equal(diagnostics.nonnegativeOrganDryMass, true)
  assert.equal(diagnostics.initialStateUnchanged, true)

  await runExperiment({ ...inputs, out: repeat })
  for (const filename of outputs) {
    assert.deepEqual(await readFile(join(out, filename)), await readFile(join(repeat, filename)))
  }

  const result = JSON.parse(await readFile(join(out, outputs[1]), 'utf8'))
  assert.equal(result.dataKind, 'synthetic')
  assert.equal(result.history[0].date, '2026-03-31')
  assert.equal(result.history[1].date, inputs.start)
  assert.equal(result.history.at(-1).date, inputs.end)
  assert.deepEqual(result.initialPlantState, JSON.parse(await readFile(inputs.initial, 'utf8')))
  const [, ...rows] = (await readFile(join(out, outputs[0]), 'utf8')).trimEnd().split('\n')
  const expectedRows = result.history.flatMap(snapshot => snapshot.plants.map(plant => {
    const { heightCm, stemDiameterMm, leafCount, leafAreaCm2, flowerCount, fruitCount, fruitFreshMassG } = plant.metrics
    const nodes = plant.organs.filter(organ => organ.organType === 'stem').length
    const dryMass = plant.organs.reduce((sum, organ) => sum + organ.dryMassG, 0)
    return [result.dataKind, snapshot.date, snapshot.dayIndex, plant.plantId, heightCm, stemDiameterMm,
      nodes, leafCount, leafAreaCm2, flowerCount, fruitCount, fruitFreshMassG, dryMass].join(',')
  }))
  assert.deepEqual(rows, expectedRows)
  const last = result.history.at(-1)
  const fruit = last.plants.flatMap(plant => plant.organs.filter(organ => organ.organType === 'fruit'))
  assert.equal(fruit.length, 48)
  assert.ok(fruit.every(organ => organ.geometry.maturityStage < 1))
  const sumFreshMass = fruit.reduce((sum, organ) => sum + organ.geometry.freshMassG, 0)
  assert.ok(Math.abs(last.populationMetrics.estimatedYieldKg * 1000 - sumFreshMass) < 1e-10)
  await assert.rejects(runExperiment({ ...inputs, out }), { code: 'EEXIST' })
  for (const filename of outputs) {
    assert.deepEqual(await readFile(join(out, filename)), await readFile(join(repeat, filename)))
  }
})

test('experiment rejects missing or blank DLI and invalid date coverage before creating output', async t => {
  const directory = await temporaryDirectory(t)
  const out = join(directory, 'output')
  const environment = join(directory, 'environment.csv')
  await writeFile(environment, 'date,mean_temp_c,mean_illuminance_lx\n2026-04-01,25,500\n')
  await assert.rejects(runExperiment({ ...inputs, environment, out }), { code: 'MISSING_DLI', rowNumber: 1 })
  await writeFile(environment, 'date,mean_temp_c,dli_mol_m2_day\n2026-04-01,25,\n')
  await assert.rejects(runExperiment({ ...inputs, environment, out }), { code: 'MISSING_DLI', rowNumber: 2 })
  await assert.rejects(runExperiment({ ...inputs, out, start: '2026-04-02' }), { code: 'INVALID_INITIAL_DATE' })
  await assert.rejects(runExperiment({ ...inputs, out, end: '2026-05-01' }), { code: 'MISSING_DATE' })
})

test('experiment rejects duplicate dates, invalid layouts and invalid model parameters', async t => {
  const directory = await temporaryDirectory(t)
  const out = join(directory, 'output')
  const environment = join(directory, 'duplicate.csv')
  await writeFile(environment, 'date,mean_temp_c,dli_mol_m2_day\n2026-04-01,25,15\n2026-04-01,25,15\n')
  await assert.rejects(runExperiment({ ...inputs, environment, out }), { code: 'DUPLICATE_DATE', rowNumber: 3 })
  const layout = join(directory, 'layout.json')
  const originalLayout = JSON.parse(await readFile(inputs.layout, 'utf8'))
  await writeFile(layout, JSON.stringify({ ...originalLayout, rowCount: originalLayout.plantCount + 1 }))
  await assert.rejects(runExperiment({ ...inputs, layout, out }), { code: 'INVALID_PLANTING_LAYOUT' })
  const parameters = join(directory, 'parameters.json')
  const originalParameters = JSON.parse(await readFile(inputs.parameters, 'utf8'))
  originalParameters.thermal.phyllochronDegreeDays = 0
  await writeFile(parameters, JSON.stringify(originalParameters))
  await assert.rejects(runExperiment({ ...inputs, parameters, out }), { code: 'INVALID_MODEL_PARAMETERS' })
  originalParameters.thermal.phyllochronDegreeDays = 50
  delete originalParameters.parameterSources['thermal.phyllochronDegreeDays']
  await writeFile(parameters, JSON.stringify(originalParameters))
  await assert.rejects(runExperiment({ ...inputs, parameters, out }), { code: 'INVALID_PARAMETER_SOURCE' })
})

test('mass audit detects incorrect allocations even when total plant mass balances', () => {
  const stem = { organId: 'P001-STEM-N01', organType: 'stem', dryMassG: 1 }
  const flower = { organId: 'P001-FLOWER-I01-F01', organType: 'flower', dryMassG: 2 }
  const fruit = { organId: 'P001-FRUIT-I01-F01', organType: 'fruit', dryMassG: 2 }
  const snapshot = organs => ({
    date: '2026-04-01', environment: { dliMolM2Day: 0 },
    plants: [{ plantId: 'P001', metrics: { leafAreaCm2: 20 }, organs }],
  })
  const parameters = {
    photosynthesis: { radiationUseEfficiencyGPerMJ: 1, lightExtinctionCoefficient: 1, parEnergyMJPerMol: 1 },
    allocation: { sinkStrength: { stem: 1, fruit: 2 } },
  }
  const previous = snapshot([stem, flower])
  assert.deepEqual(checkMassBalance(previous, snapshot([stem, fruit]), 1, parameters), {
    maxResidualG: 0, maxOrganResidualG: 0,
  })
  const corrupt = snapshot([{ ...stem, dryMassG: 2 }, { ...fruit, dryMassG: 1 }])
  assert.throws(() => checkMassBalance(previous, corrupt, 1, parameters), { code: 'ORGAN_DRY_MASS_IMBALANCE' })
})

test('evaluation reports signed error and leaves unmatched or missing measurements out of aggregates', async t => {
  const dir = await temporaryDirectory(t)
  const observations = join(dir, 'observations.csv')
  const simulation = join(dir, 'simulation.json')
  await writeFile(observations, 'date,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g\n' +
    '2026-04-01,P001,18,,,,,,,\n2026-04-01,P002,30,,,,,,,\n2026-04-01,P003,4,,,,,,,\n')
  await writeFile(simulation, JSON.stringify({ dataKind: 'synthetic', history: [
    { date: '2026-04-01', plants: [{ plantId: 'P001', metrics: { heightCm: 20 } }, { plantId: 'P003', metrics: { heightCm: 0 } }] },
  ] }))
  const context = join(dir, 'context.json')
  const identity = { season: 'synthetic', batch: 'demo', level: 'plant', units: 'simulation-contract-v1', plantIdentity: 'demo-fixture', dataKind: 'synthetic' }
  await writeFile(context, JSON.stringify({ observation: identity, simulation: identity }))
  const args = ['scripts/evaluate-simulation.js', observations, simulation, context]
  const { stdout } = await exec(process.execPath, args)
  const output = JSON.parse(stdout)
  assert.equal(output.simulationDataKind, 'synthetic')
  assert.equal(output.unmatched, 1)
  assert.equal(output.matchRate, 2 / 3)
  assert.deepEqual(output.metrics.heightCm, { count: 2, mae: 3, rmse: Math.sqrt(10), bias: -1 })
  assert.deepEqual(output.metrics.stemDiameterMm, { count: 0, mae: null, rmse: null, bias: null })
  await writeFile(context, JSON.stringify({ observation: { ...identity, season: 'summer' }, simulation: identity }))
  await assert.rejects(exec(process.execPath, args), /INCOMPATIBLE_COMPARISON_BATCH/)
})

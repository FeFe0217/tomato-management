import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import {
  exportSimulationJson, isCalendarDate, parseEnvironmentCsv, SimulationInputError,
} from '../src/modules/simulation/data/index.js'
import { createSimulationEngine } from '../src/modules/simulation/engine/createSimulationEngine.js'

const dayMs = 86_400_000

function fail(code, message, field = null, rowNumber = null) {
  throw new SimulationInputError(code, message, field, rowNumber)
}

async function readJson(path) {
  const text = await readFile(path, 'utf8')
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch (error) {
    fail('INVALID_JSON', path + ': ' + error.message)
  }
}

function validateParameterSources(parameters) {
  const { thermal, photosynthesis, allocation, morphology, reproduction, parameterSources } = parameters
  const groups = { thermal, photosynthesis, 'allocation.sinkStrength': allocation.sinkStrength, morphology, reproduction }
  for (const [group, values] of Object.entries(groups)) {
    for (const name of Object.keys(values)) {
      const field = group + '.' + name
      const source = parameterSources?.[field]
      if (!['estimated', 'literature', 'measured'].includes(source?.sourceType) ||
          ![source.reference, source.note].every(text => typeof text === 'string' && text.trim())) {
        fail('INVALID_PARAMETER_SOURCE', 'Expected sourceType, reference and note for ' + field, field)
      }
    }
  }
  for (const key of ['schemaVersion', 'modelId', 'modelVersion']) {
    if (typeof parameters[key] !== 'string' || !parameters[key].trim())
      fail('INVALID_MODEL_PARAMETERS', 'Missing parameter metadata: ' + key, key)
  }
}

function checkSnapshot(snapshot) {
  const values = [snapshot]
  while (values.length) {
    const value = values.pop()
    if (typeof value === 'number' && !Number.isFinite(value))
      fail('NONFINITE_SIMULATION_OUTPUT', 'Non-finite number on ' + snapshot.date)
    if (value !== null && typeof value === 'object') {
      for (const child of Object.values(value)) values.push(child)
    }
  }
  for (const plant of snapshot.plants) {
    if (plant.organs.some(organ => organ.dryMassG < 0))
      fail('NEGATIVE_DRY_MASS', 'Negative organ dry mass on ' + snapshot.date + ' for ' + plant.plantId)
  }
}

const dryMass = plant => plant.organs.reduce((sum, organ) => sum + organ.dryMassG, 0)

// Returns the largest residuals over all plants and all organs on this day.
export function checkMassBalance(previous, current, areaM2, { photosynthesis, allocation }) {
  const { radiationUseEfficiencyGPerMJ, lightExtinctionCoefficient, parEnergyMJPerMol } = photosynthesis
  let maxResidualG = 0
  let maxOrganResidualG = 0
  const previousPlants = new Map(previous.plants.map(plant => [plant.plantId, plant]))
  for (const plant of current.plants) {
    const before = previousPlants.get(plant.plantId)
    if (!before) fail('SIMULATION_PLANT_MISMATCH', 'Unexpected or duplicate plant ' + plant.plantId)
    previousPlants.delete(plant.plantId)
    const lai = before.metrics.leafAreaCm2 / (10_000 * areaM2)
    const intercepted = -Math.expm1(-lightExtinctionCoefficient * lai)
    const produced = current.environment.dliMolM2Day * parEnergyMJPerMol *
      intercepted * areaM2 * radiationUseEfficiencyGPerMJ
    const oldMass = dryMass(before)
    const newMass = dryMass(plant)
    const residual = Math.abs(newMass - oldMass - produced)
    const tolerance = 1e-10 * Math.max(1, oldMass, newMass, produced)
    if (!Number.isFinite(residual) || residual > tolerance)
      fail('DRY_MASS_IMBALANCE', 'Dry mass does not balance on ' + current.date + ' for ' + plant.plantId)
    maxResidualG = Math.max(maxResidualG, residual)

    const previousOrgans = new Map(before.organs.map(organ => [organ.organId, organ]))
    const currentIds = new Set(plant.organs.map(organ => organ.organId))
    if (currentIds.size !== plant.organs.length)
      fail('SIMULATION_ORGAN_MISMATCH', 'Duplicate organ ID for ' + plant.plantId + ' on ' + current.date)
    const sinks = allocation.sinkStrength
    const totalSink = plant.organs.reduce((total, organ) => total + sinks[organ.organType], 0)
    for (const organ of plant.organs) {
      let predecessorId = organ.organId
      if (!previousOrgans.has(predecessorId) && organ.organType === 'fruit') {
        const flowerId = organ.organId.replace('-FRUIT-', '-FLOWER-')
        if (!currentIds.has(flowerId)) predecessorId = flowerId
      }
      const carriedMass = previousOrgans.get(predecessorId)?.dryMassG ?? 0
      previousOrgans.delete(predecessorId)
      const expectedMass = carriedMass + produced * sinks[organ.organType] / totalSink
      const organResidual = Math.abs(organ.dryMassG - expectedMass)
      const organTolerance = 1e-10 * Math.max(1, organ.dryMassG, expectedMass)
      if (!Number.isFinite(organResidual) || organResidual > organTolerance)
        fail('ORGAN_DRY_MASS_IMBALANCE', 'Dry mass does not balance for ' + organ.organId + ' on ' + current.date)
      maxOrganResidualG = Math.max(maxOrganResidualG, organResidual)
    }
    if (previousOrgans.size)
      fail('SIMULATION_ORGAN_MISMATCH', 'Unaccounted organ for ' + plant.plantId + ' on ' + current.date)
  }
  if (previousPlants.size)
    fail('SIMULATION_PLANT_MISMATCH', 'Missing plant on ' + current.date)
  return { maxResidualG, maxOrganResidualG }
}

function plantMetricsCsv(history, dataKind) {
  const header = 'data_kind,date,day_index,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g,total_dry_mass_g'
  const rows = history.flatMap(({ date, dayIndex, plants }) => plants.map(plant => {
    const { heightCm, stemDiameterMm, leafCount, leafAreaCm2, flowerCount, fruitCount, fruitFreshMassG } = plant.metrics
    const nodeCount = plant.organs.filter(organ => organ.organType === 'stem').length
    return [dataKind, date, dayIndex, plant.plantId, heightCm, stemDiameterMm, nodeCount,
      leafCount, leafAreaCm2, flowerCount, fruitCount, fruitFreshMassG, dryMass(plant)].join(',')
  }))
  return [header, ...rows].join('\n') + '\n'
}

export async function runExperiment({ environment, initial, parameters, layout, start, end, out, dataKind }) {
  if (!isCalendarDate(start) || !isCalendarDate(end) || start > end)
    fail('INVALID_EXPERIMENT_DATE_RANGE', 'Expected inclusive YYYY-MM-DD start and end, with start <= end')
  if (!['synthetic', 'user-supplied'].includes(dataKind))
    fail('INVALID_DATA_KIND', 'Use synthetic or user-supplied')

  const [csv, initialPlantState, biologicalParameters, plantingLayout] = await Promise.all([
    readFile(environment, 'utf8'), readJson(initial), readJson(parameters), readJson(layout),
  ])
  const header = csv.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0].split(',')
  if (!header.includes('dli_mol_m2_day'))
    fail('MISSING_DLI', 'Environment CSV requires dli_mol_m2_day. Illuminance (lx) cannot substitute.', 'dli_mol_m2_day', 1)
  let series
  try {
    series = await parseEnvironmentCsv({ text: async () => csv })
  } catch (error) {
    const columns = csv.split(/\r?\n/)[error.rowNumber - 1]?.split(',')
    const missingValue = error.field === 'dli_mol_m2_day' && columns?.[2]?.trim() === ''
    const omittedColumn = error.code === 'INVALID_CSV_HEADER' && error.rowNumber > 1 && columns?.length === 2
    if (error instanceof SimulationInputError && (missingValue || omittedColumn)) {
      fail('MISSING_DLI', 'Missing DLI value. Illuminance (lx) cannot substitute.', error.field, error.rowNumber)
    }
    throw error
  }
  const environmentSeries = series.filter(record => record.date >= start && record.date <= end)
  if (environmentSeries[0]?.date !== start || environmentSeries.at(-1)?.date !== end)
    fail('MISSING_DATE', 'Environment CSV must cover every date in the requested interval', 'date')
  if (!isCalendarDate(initialPlantState?.observationDate) ||
      Date.parse(start) - Date.parse(initialPlantState.observationDate) !== dayMs) {
    fail('INVALID_INITIAL_DATE', 'Initial observationDate must be the calendar day before start', 'observationDate')
  }

  const areaM2 = plantingLayout?.rowSpacingCm * plantingLayout?.plantSpacingCm / 10_000
  if (![plantingLayout?.plantCount, plantingLayout?.rowCount].every(Number.isSafeInteger) ||
      !Number.isFinite(areaM2) || areaM2 <= 0) {
    fail('INVALID_PLANTING_LAYOUT', 'Layout requires safe integer counts and finite positive ground area')
  }
  const initialBefore = JSON.stringify(initialPlantState)
  const engine = createSimulationEngine({
    initialPlantState, modelConfig: { biologicalParameters }, plantingLayout, environmentSeries,
  })
  let previous = engine.initialize()
  validateParameterSources(biologicalParameters)
  checkSnapshot(previous)
  const { baseTemperatureC, phyllochronDegreeDays } = biologicalParameters.thermal
  const totalThermalTime = environmentSeries.reduce((time, record) =>
    time + Math.max(0, record.meanTempC - baseTemperatureC), 0)
  if (!Number.isFinite(totalThermalTime) ||
      !Number.isSafeInteger(initialPlantState.nodeCount + Math.floor(totalThermalTime / phyllochronDegreeDays)))
    fail('INVALID_MODEL_PARAMETERS', 'Temperature and phyllochron imply a node count outside the safe integer range')
  let maxDryMassResidualG = 0
  let maxOrganDryMassResidualG = 0
  for (const record of environmentSeries) {
    const current = engine.step()
    if (current.date !== record.date || current.dayIndex !== previous.dayIndex + 1)
      fail('SIMULATION_DATE_MISMATCH', 'Unexpected snapshot date or day index')
    checkSnapshot(current)
    const balance = checkMassBalance(previous, current, areaM2, biologicalParameters)
    maxDryMassResidualG = Math.max(maxDryMassResidualG, balance.maxResidualG)
    maxOrganDryMassResidualG = Math.max(maxOrganDryMassResidualG, balance.maxOrganResidualG)
    previous = current
  }
  if (JSON.stringify(initialPlantState) !== initialBefore)
    fail('INITIAL_STATE_MUTATED', 'The experiment modified its initial plant state')

  const history = engine.getHistory()
  const configuration = { dataKind, start, end, observationDate: initialPlantState.observationDate,
    plantingLayout, modelId: biologicalParameters.modelId, modelVersion: biologicalParameters.modelVersion }
  const diagnostics = {
    simulatedDays: environmentSeries.length,
    snapshotsIncludingInitial: history.length,
    plantRowsIncludingInitial: history.length * plantingLayout.plantCount,
    maxDryMassResidualG, maxOrganDryMassResidualG, finiteOutputs: true, nonnegativeOrganDryMass: true,
    dryMassBalanced: true, initialStateUnchanged: true,
  }
  const report = { configuration, parameterSources: biologicalParameters.parameterSources, diagnostics }
  const result = JSON.parse(exportSimulationJson({
    initialPlantState, plantingLayout, biologicalParameters, environmentSeries, history,
  }))

  // A fresh directory prevents overwriting any previous experiment or source file.
  await mkdir(out)
  await Promise.all([
    writeFile(join(out, 'plant-metrics.csv'), plantMetricsCsv(history, dataKind), { flag: 'wx' }),
    writeFile(join(out, 'simulation-result.json'), JSON.stringify({ dataKind, ...result }, null, 2) + '\n', { flag: 'wx' }),
    writeFile(join(out, 'experiment-report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' }),
  ])
  return report
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const optionNames = ['environment', 'initial', 'parameters', 'layout', 'start', 'end', 'out', 'data-kind']
    const { values } = parseArgs({
      options: Object.fromEntries(optionNames.map(name => [name, { type: 'string' }])),
    })
    for (const name of optionNames) {
      if (!values[name]) throw new Error('Required option: --' + name)
    }
    const { configuration, diagnostics } = await runExperiment({ ...values, dataKind: values['data-kind'] })
    console.log(JSON.stringify({ configuration, diagnostics }, null, 2))
  } catch (error) {
    const location = [error.field, error.rowNumber && 'row ' + error.rowNumber].filter(Boolean).join(', ')
    console.error([error.code, error.message, location].filter(Boolean).join(' | '))
    process.exitCode = 1
  }
}

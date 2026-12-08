export class SimulationInputError extends Error {
  constructor(code, message, field = null, rowNumber = null) {
    super(message)
    this.name = 'SimulationInputError'
    Object.assign(this, { code, field, rowNumber })
  }
}

const metrics = {
  height_cm: 'heightCm',
  stem_diameter_mm: 'stemDiameterMm',
  node_count: 'nodeCount',
  leaf_count: 'leafCount',
  leaf_area_cm2: 'leafAreaCm2',
  flower_count: 'flowerCount',
  fruit_count: 'fruitCount',
  fruit_fresh_mass_g: 'fruitFreshMassG',
}

export function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value
}

async function read(file, header) {
  if (typeof file?.text !== 'function') {
    throw new SimulationInputError('INVALID_CSV_FILE', 'Expected a readable CSV file')
  }
  const [first, ...lines] = (await file.text()).replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  if (first !== header.join(',')) {
    throw new SimulationInputError('INVALID_CSV_HEADER', 'Unexpected CSV header', null, 1)
  }
  return lines.map((line, index) => {
    const row = index + 2
    const values = line.trim().split(',').map(value => value.trim())
    if (values.length !== header.length) {
      throw new SimulationInputError('INVALID_CSV_HEADER', 'Unexpected number of columns', null, row)
    }
    const date = values[0]
    const parsed = new Date(date)
    if (!isCalendarDate(date)) {
      throw new SimulationInputError('INVALID_DATE', 'Expected a valid YYYY-MM-DD date', 'date', row)
    }
    return { date, day: +parsed / 86400000, values, row }
  })
}

function number(value, field, row, { optional = false, min = 0, integer = false } = {}) {
  if (optional && value === '') return null
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(+value) || +value < min || (integer && !Number.isSafeInteger(+value))) {
    throw new SimulationInputError('INVALID_NUMBER', 'Invalid numeric value', field, row)
  }
  return Number(value)
}

export async function parseEnvironmentCsv(file) {
  const rows = await read(file, ['date', 'mean_temp_c', 'dli_mol_m2_day'])
  if (!rows.length) throw new SimulationInputError('MISSING_DATE', 'Environment series is empty', 'date')
  const seen = new Set()
  return rows.map(({ date, day, values, row }, i) => {
    if (seen.has(date)) throw new SimulationInputError('DUPLICATE_DATE', 'Duplicate environment date', 'date', row)
    seen.add(date)
    if (i && day !== rows[i - 1].day + 1) {
      throw new SimulationInputError('MISSING_DATE', 'Environment dates must be consecutive and ascending', 'date', row)
    }
    return {
      date,
      meanTempC: number(values[1], 'mean_temp_c', row, { min: -273.15 }),
      dliMolM2Day: number(values[2], 'dli_mol_m2_day', row),
    }
  })
}

export async function parseObservationCsv(file) {
  const entries = Object.entries(metrics)
  const rows = await read(file, ['date', 'plant_id', ...Object.keys(metrics)])
  const seen = new Set()
  return rows.map(({ date, values, row }) => {
    const plantId = values[1]
    if (!plantId || /[\u0000-\u001f\u007f]/.test(plantId)) throw new SimulationInputError('INVALID_INITIAL_STATE', 'Plant ID is required and cannot contain control characters', 'plant_id', row)
    const key = JSON.stringify([date, plantId])
    if (seen.has(key)) throw new SimulationInputError('DUPLICATE_DATE', 'Duplicate plant observation on this date', 'date', row)
    seen.add(key)
    return { date, plantId, ...Object.fromEntries(entries.map(([field, prop], i) =>
      [prop, number(values[i + 2], field, row, { optional: true, integer: field.endsWith('_count') })])) }
  })
}

export function compareObservationData(observations, history) {
  const plants = new Map(history.map(snapshot => [snapshot.date, new Map(snapshot.plants.map(plant => [plant.plantId, plant]))]))
  return observations.map(observation => {
    const { date, plantId } = observation
    const plant = plants.get(date)?.get(plantId)
    const values = Object.values(metrics).map(field => {
      const observed = observation[field] ?? null
      // Every stem segment represents one node in the public snapshot.
      const simulated = (field === 'nodeCount' && Array.isArray(plant?.organs)
        ? plant.organs.filter(organ => organ.organType === 'stem').length
        : plant?.metrics?.[field]) ?? null
      return [field, { observed, simulated, absoluteError: observed === null || simulated === null ? null : Math.abs(observed - simulated) }]
    })
    return { date, plantId, matched: Boolean(plant), metrics: Object.fromEntries(values) }
  })
}

export function exportMetricsCsv(history) {
  const header = 'date,day_index,mean_temp_c,dli_mol_m2_day,plant_count,average_height_cm,average_leaf_area_cm2,total_fruit_count,estimated_yield_kg'
  return [header, ...history.map(({ date, dayIndex, environment, populationMetrics: m }) =>
    [date, dayIndex, environment?.meanTempC, environment?.dliMolM2Day, m.plantCount, m.averageHeightCm, m.averageLeafAreaCm2, m.totalFruitCount, m.estimatedYieldKg].join(','))].join('\n') + '\n'
}

export function exportSimulationJson(result) {
  const { initialPlantState, plantingLayout, biologicalParameters, environmentSeries, history } = result
  const { modelId, modelVersion } = biologicalParameters
  return JSON.stringify({
    schemaVersion: '1.0.0', modelId, modelVersion, initialPlantState, plantingLayout,
    biologicalParameters, environmentSeries, history,
  }, null, 2) + '\n'
}

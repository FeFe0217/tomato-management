import { SimulationInputError, isCalendarDate } from './index.js'

const metricUnits = {
  meanTempC: '°C',
  meanIlluminanceLx: 'lx',
  heightCm: 'cm',
  stemDiameterMm: 'mm',
  nodeCount: 'count',
  leafCount: 'count',
  leafAreaCm2: 'cm2',
  flowerCount: 'count',
  fruitCount: 'count',
  fruitFreshMassG: 'g',
  rootDryMassG: 'g',
  stemDryMassG: 'g',
  leafDryMassG: 'g',
  fruitDryMassG: 'g',
  fruitsPerTruss: 'count',
  singleFruitMassG: 'g',
  fruitDiameterMm: 'mm',
}
const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i
const dayMs = 86400000

function reject(code, field, row, message) {
  throw new SimulationInputError(code, message, field, row)
}

function isMissing(value) {
  return value == null || (typeof value === 'string' && value.trim() === '')
}

// Workbook layouts are mapped by the caller. A metric is assigned only after
// the source meaning and unit are confirmed; unresolved cells retain provenance.
export function normalizeObservedMeasurements(records) {
  if (!Array.isArray(records))
    reject('INVALID_OBSERVATION_RECORDS', null, null, 'Expected an array of observation records')
  const seen = new Set()
  return Array.from(records, (record, i) => {
    const row = i + 1
    const { season, date = null, plantId = null, sampleId = null, metric = null, source } = record ?? {}
    if (!['winter', 'summer'].includes(season))
      reject('INVALID_SEASON', 'season', row, 'Expected winter or summer')
    if (date !== null && !isCalendarDate(date))
      reject('INVALID_DATE', 'date', row, 'Expected a valid YYYY-MM-DD date or null')
    for (const [field, id] of [['plantId', plantId], ['sampleId', sampleId]]) {
      if (id !== null && (typeof id !== 'string' || !id || id !== id.trim() || /[\u0000-\u001f\u007f]/.test(id)))
        reject('INVALID_OBSERVATION_ID', field, row, 'Expected a nonempty identifier without surrounding whitespace or control characters, or null')
    }
    if (![source?.file, source?.sheet, source?.cell, source?.field].every(value => typeof value === 'string' && value.trim()))
      reject('INVALID_OBSERVATION_SOURCE', 'source', row, 'Expected file, sheet, cell and original field')
    if (source.row !== undefined && (!Number.isSafeInteger(source.row) || source.row < 1))
      reject('INVALID_OBSERVATION_SOURCE', 'source.row', row, 'Expected a positive source row number')
    const key = JSON.stringify([source.file, source.sheet, source.cell])
    if (seen.has(key)) reject('DUPLICATE_OBSERVATION', 'source.cell', row, 'Source cell was mapped more than once')
    seen.add(key)

    const rawValue = record.rawValue ?? null
    const rawUnit = record.rawUnit ?? null
    if (rawUnit !== null && (typeof rawUnit !== 'string' || !rawUnit.trim()))
      reject('INVALID_OBSERVATION_UNIT', 'rawUnit', row, 'Expected an original unit or null')
    if (rawValue !== null && typeof rawValue !== 'string' && !Number.isFinite(rawValue))
      reject('INVALID_NUMBER', 'rawValue', row, 'Expected original text or a finite numeric value')
    if (metric !== null && (!Object.hasOwn(metricUnits, metric) || rawUnit !== metricUnits[metric]))
      reject('INVALID_OBSERVATION_UNIT', 'rawUnit', row, 'Metric requires a confirmed matching unit')
    const missing = isMissing(rawValue)
    let value = null
    if (!missing && metric !== null) {
      const numeric = typeof rawValue === 'number' ||
        (typeof rawValue === 'string' && numberPattern.test(rawValue.trim()))
      value = numeric ? Number(rawValue) : NaN
      const minimum = metric === 'meanTempC' ? -273.15 : 0
      if (!Number.isFinite(value) || value < minimum || (rawUnit === 'count' && !Number.isSafeInteger(value)))
        reject('INVALID_NUMBER', 'rawValue', row, 'Invalid measurement')
    }
    return { season, date, plantId, sampleId, metric, value, rawValue, rawUnit,
      status: missing ? 'missing' : metric === null ? 'unmapped' : 'observed',
      source: { ...source } }
  })
}

// Reads only the simple four-column output of extract-observed-weather.py.
export async function parseObservedWeatherCsv(file, { season, sourceFile } = {}) {
  if (typeof file?.text !== 'function')
    reject('INVALID_CSV_FILE', null, null, 'Expected a readable CSV file')
  if (!['winter', 'summer'].includes(season))
    reject('INVALID_SEASON', 'season', null, 'Expected winter or summer')
  if (typeof sourceFile !== 'string' || !sourceFile.trim())
    reject('INVALID_OBSERVATION_SOURCE', 'sourceFile', null, 'Expected the original workbook name')
  const [header, ...rows] = (await file.text()).replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  if (header !== 'date,mean_temp_c,mean_illuminance_lx,source_row')
    reject('INVALID_CSV_HEADER', null, 1, 'Expected the observed weather extract header')
  if (!rows.length) reject('MISSING_DATE', 'date', null, 'No observed weather dates')

  let previous
  const seen = new Set()
  const measurements = rows.flatMap((line, i) => {
    const columns = line.split(',')
    const [date, temperature, illuminance, sourceRow] = columns
    const row = i + 2
    if (columns.length !== 4)
      reject('INVALID_CSV_HEADER', null, row, 'Expected four CSV columns')
    if (!isCalendarDate(date)) reject('INVALID_DATE', 'date', row, 'Invalid observed weather date')
    if (seen.has(date)) reject('DUPLICATE_DATE', 'date', row, 'Duplicate observed weather date')
    const timestamp = Date.parse(date)
    if (previous !== undefined && timestamp - previous !== dayMs)
      reject('MISSING_DATE', 'date', row, 'Expected ascending, consecutive observed weather dates')
    seen.add(date)
    previous = timestamp
    if (!/^[1-9]\d*$/.test(sourceRow) || !Number.isSafeInteger(+sourceRow) || +sourceRow < 2)
      reject('INVALID_OBSERVATION_SOURCE', 'source_row', row, 'Expected an Excel data row')
    return [
      ['meanTempC', temperature, '°C', '温度均值（℃）'],
      ['meanIlluminanceLx', illuminance, 'lx', '光照均值（lx）'],
    ].map(([metric, rawValue, rawUnit, field]) => ({
      season, date, metric, rawValue, rawUnit,
      source: { file: sourceFile, sheet: '日均统计', cell: field + ':' + sourceRow, field, row: +sourceRow },
    }))
  })
  try {
    return normalizeObservedMeasurements(measurements)
  } catch (error) {
    if (error instanceof SimulationInputError && error.rowNumber != null) {
      error.rowNumber = Math.floor((error.rowNumber - 1) / 2) + 2
    }
    throw error
  }
}

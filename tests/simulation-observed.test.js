import assert from 'node:assert/strict'
import { test } from 'node:test'
import { normalizeObservedMeasurements, parseObservedWeatherCsv } from '../src/modules/simulation/data/observed.js'

const file = text => ({ text: async () => text })
const header = 'date,mean_temp_c,mean_illuminance_lx,source_row'
const options = { season: 'winter', sourceFile: 'example.xlsx' }

test('weather preserves raw units, provenance, numeric zero and missing values without inventing DLI', async () => {
  const rows = await parseObservedWeatherCsv(file('\uFEFF' + header +
    '\r\n2024-02-28,10,0,2\r\n2024-02-29,,134,3\r\n2024-03-01,12,,4'), options)
  assert.equal(rows.length, 6)
  assert.equal(rows[1].value, 0)
  assert.equal(rows[1].rawValue, '0')
  assert.equal(rows[1].rawUnit, 'lx')
  assert.equal(rows[1].season, 'winter')
  assert.equal(rows[2].value, null)
  assert.equal(rows[2].rawValue, '')
  assert.equal(rows[2].status, 'missing')
  assert.equal(rows[2].source.row, 3)
  assert.equal(rows[5].value, null)
  assert.ok(rows.every(row => row.metric !== 'dliMolM2Day'))
  assert.equal((await parseObservedWeatherCsv(file(header + '\n2024-02-28,10,0,2'),
    { ...options, season: 'summer' }))[0].season, 'summer')
})

test('weather rejects invalid dates, duplicate dates, gaps and invalid measurements', async () => {
  for (const [rows, code] of [
    ['2025-02-29,20,1,2', 'INVALID_DATE'],
    ['2025-02-28,20,1,2\n2025-02-28,20,2,3', 'DUPLICATE_DATE'],
    ['2025-02-28,20,1,2\n2025-03-02,20,2,3', 'MISSING_DATE'],
    ['2025-02-28,20,-1,2', 'INVALID_NUMBER'],
    ['2025-02-28,20,1,x', 'INVALID_OBSERVATION_SOURCE'],
  ]) {
    await assert.rejects(parseObservedWeatherCsv(file(header + '\n' + rows), options), { code })
  }
})

test('workbook measurements preserve unresolved fields and distinguish sample and plant IDs', () => {
  const source = { file: 'example.xlsx', sheet: 'Sheet1', cell: 'D4', field: 'dry mass' }
  const base = { season: 'summer', sampleId: '01', rawValue: 2, rawUnit: 'g', source }
  const [mapped, unresolved] = normalizeObservedMeasurements([
    { ...base, metric: 'stemDryMassG' },
    { ...base, rawUnit: null, source: { ...source, cell: 'E4' } },
  ])
  assert.equal(mapped.sampleId, '01')
  assert.equal(mapped.plantId, null)
  assert.equal(mapped.date, null)
  assert.equal(mapped.value, 2)
  assert.equal(unresolved.status, 'unmapped')
  assert.equal(unresolved.rawValue, 2)
  assert.equal(unresolved.value, null)
  assert.throws(() => normalizeObservedMeasurements([base, base]), { code: 'DUPLICATE_OBSERVATION' })
  assert.throws(() => normalizeObservedMeasurements([{ ...base, metric: 'heightCm' }]), {
    code: 'INVALID_OBSERVATION_UNIT',
  })
})

test('weather numeric errors identify the CSV line, and provenance is mandatory', async () => {
  const text = header + '\n2026-04-01,24,12,5\n2026-04-02,25,invalid,6'
  await assert.rejects(parseObservedWeatherCsv(file(text), options), {
    code: 'INVALID_NUMBER', rowNumber: 3,
  })
  await assert.rejects(parseObservedWeatherCsv(file(text), { season: 'winter' }), {
    code: 'INVALID_OBSERVATION_SOURCE', field: 'sourceFile',
  })
  assert.throws(() => normalizeObservedMeasurements(null), { code: 'INVALID_OBSERVATION_RECORDS' })
})

test('unmapped values retain labels and zero but reject invalid raw types and units', () => {
  const record = { season: 'summer', rawValue: 0, rawUnit: 'original label',
    source: { file: 'x.xlsx', sheet: 'sheet', cell: 'D1', field: 'unknown' } }
  const [measurement] = normalizeObservedMeasurements([record])
  assert.equal(measurement.status, 'unmapped')
  assert.equal(measurement.rawValue, 0)
  assert.equal(measurement.rawUnit, 'original label')
  assert.throws(() => normalizeObservedMeasurements([{ ...record, rawValue: Infinity }]), { code: 'INVALID_NUMBER' })
  assert.throws(() => normalizeObservedMeasurements([{ ...record, rawUnit: false }]), { code: 'INVALID_OBSERVATION_UNIT' })
})

test('rejects ambiguous IDs and source rows without changing raw dates or values', () => {
  const source = { file: 'example.xlsx', sheet: 'Sheet1', cell: 'B2', field: 'plant height', row: 2 }
  const record = { season: 'summer', date: '2025-03-10', plantId: '1-1', rawValue: ' 3.0 ', source }
  const [normalized] = normalizeObservedMeasurements([record])
  assert.equal(normalized.date, '2025-03-10')
  assert.equal(normalized.rawValue, ' 3.0 ')
  assert.equal(normalized.rawUnit, null)
  assert.deepEqual(normalized.source, source)
  for (const plantId of [123, ' P001 ', 'P00\n1']) {
    assert.throws(() => normalizeObservedMeasurements([{ ...record, plantId }]), {
      code: 'INVALID_OBSERVATION_ID', field: 'plantId',
    })
  }
  assert.throws(() => normalizeObservedMeasurements([{ ...record, source: { ...source, row: 0 } }]),
    { code: 'INVALID_OBSERVATION_SOURCE', field: 'source.row' })
})

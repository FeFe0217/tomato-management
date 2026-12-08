import assert from 'node:assert/strict'
import { test } from 'node:test'
import { evaluateObservationRows } from '../src/modules/simulation/data/evaluation.js'

const date = '2026-04-01'
const identity = { season: 'winter', batch: 'trial-a', level: 'plant', units: 'simulation-contract-v1', plantIdentity: 'trial-a-verified' }
const context = {
  observation: { ...identity, dataKind: 'observed' },
  simulation: { ...identity, dataKind: 'user-supplied' },
}
const observations = [{ date, plantId: 'P001', heightCm: 0 }, { date, plantId: 'P002', heightCm: 5 }]
const history = [{ date, plants: [{ plantId: 'P001', metrics: { heightCm: 2 } }] }]
const result = { dataKind: 'user-supplied', history }

test('evaluation rejects missing context and incompatible source metadata', () => {
  assert.throws(() => evaluateObservationRows(observations, result), { code: 'MISSING_COMPARISON_CONTEXT' })
  for (const [field, value, code] of [
    ['season', 'summer', 'INCOMPATIBLE_COMPARISON_BATCH'],
    ['batch', 'trial-b', 'INCOMPATIBLE_COMPARISON_BATCH'],
    ['units', 'metres', 'INCOMPATIBLE_COMPARISON_UNITS'],
    ['level', 'truss', 'INCOMPATIBLE_COMPARISON_LEVEL'],
    ['plantIdentity', 'other-namespace', 'INCOMPATIBLE_COMPARISON_PLANTS'],
    ['plantIdentity', undefined, 'INCOMPATIBLE_COMPARISON_PLANTS'],
  ]) {
    assert.throws(() => evaluateObservationRows(observations, result, {
      ...context, observation: { ...context.observation, [field]: value },
    }), { code })
  }
  assert.throws(() => evaluateObservationRows(observations, { ...result, dataKind: 'synthetic' }, {
    ...context, simulation: { ...context.simulation, season: 'synthetic', dataKind: 'synthetic' },
  }), { code: 'INCOMPATIBLE_COMPARISON_KIND' })
})

test('evaluation rejects duplicate observations and duplicate simulation keys', () => {
  assert.throws(() => evaluateObservationRows([...observations, observations[0]], result, context),
    { code: 'DUPLICATE_OBSERVATION_RECORD' })
  assert.throws(() => evaluateObservationRows(observations, { ...result, history: [...history, ...history] }, context),
    { code: 'DUPLICATE_SIMULATION_RECORD' })
  assert.throws(() => evaluateObservationRows(observations, { ...result, history: [
    { date, plants: [...history[0].plants, ...history[0].plants] },
  ] }, context), { code: 'DUPLICATE_SIMULATION_RECORD' })
})

test('verified metadata permits comparison without turning missing or unmatched inputs into zeros', () => {
  const [matched, unmatched] = evaluateObservationRows(observations, result, context)
  assert.equal(matched.matched, true)
  assert.deepEqual(matched.metrics.heightCm, { observed: 0, simulated: 2, absoluteError: 2 })
  assert.equal(matched.metrics.leafAreaCm2.absoluteError, null)
  assert.equal(unmatched.matched, false)
  assert.equal(unmatched.metrics.heightCm.absoluteError, null)
  assert.deepEqual(evaluateObservationRows([], result, context), [])
})

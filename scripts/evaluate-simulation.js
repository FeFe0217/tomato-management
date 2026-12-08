import { readFile } from 'node:fs/promises'
import { parseObservationCsv } from '../src/modules/simulation/data/index.js'

import { evaluateObservationRows } from '../src/modules/simulation/data/evaluation.js'

const [observationPath, resultPath, contextPath] = process.argv.slice(2)
try {
  if (!observationPath || !resultPath || !contextPath)
    throw new Error('Usage: node scripts/evaluate-simulation.js observations.csv simulation-result.json comparison-context.json')
  const context = JSON.parse(await readFile(contextPath, 'utf8'))
  const observations = await parseObservationCsv({ text: () => readFile(observationPath, 'utf8') })
  const result = JSON.parse(await readFile(resultPath, 'utf8'))
  const rows = evaluateObservationRows(observations, result, context)
  const { simulation } = context
  const matched = rows.filter(row => row.matched).length
  const metrics = {}
  for (const row of rows) {
    for (const [name, { observed, simulated }] of Object.entries(row.metrics)) {
      const bucket = metrics[name] ??= { count: 0, absolute: 0, squared: 0, signed: 0 }
      if (!row.matched || !Number.isFinite(observed) || !Number.isFinite(simulated)) continue
      const error = simulated - observed
      bucket.count++
      bucket.absolute += Math.abs(error)
      bucket.squared += error ** 2
      bucket.signed += error
    }
  }
  for (const [name, { count, absolute, squared, signed }] of Object.entries(metrics)) {
    metrics[name] = {
      count, mae: count ? absolute / count : null,
      rmse: count ? Math.sqrt(squared / count) : null, bias: count ? signed / count : null,
    }
  }
  console.log(JSON.stringify({
    simulationDataKind: result.dataKind ?? 'unspecified',
    season: simulation.season, batch: simulation.batch,
    rows: rows.length, matched, unmatched: rows.length - matched,
    matchRate: rows.length ? matched / rows.length : null, metrics,
  }, null, 2))
} catch (error) {
  console.error([error.code, error.message].filter(Boolean).join(' | '))
  process.exitCode = 1
}

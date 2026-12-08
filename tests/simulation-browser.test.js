import assert from 'node:assert/strict'
import { test } from 'node:test'
import { downloadSimulationResult } from '../src/modules/simulation/browser/downloadSimulationResult.js'

test('browser downloads preserve payloads and release object URLs', async t => {
  const blobs = []
  const revoked = []
  const downloads = []
  let removed = 0
  const originalDocument = globalThis.document
  globalThis.document = {
    body: { append() {} },
    createElement: () => ({
      click() { downloads.push(this.download) },
      remove() { removed++ },
    }),
  }
  t.after(() => { globalThis.document = originalDocument })
  t.mock.method(URL, 'createObjectURL', blob => {
    blobs.push(blob)
    return 'blob:test-' + blobs.length
  })
  t.mock.method(URL, 'revokeObjectURL', url => revoked.push(url))
  downloadSimulationResult('csv', 'date\n2026-04-01\n', 'synthetic')
  downloadSimulationResult('json', '{"history":[]}', 'synthetic')
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.deepEqual(downloads, ['synthetic-simulation-metrics.csv', 'synthetic-simulation-result.json'])
  assert.equal(await blobs[0].text(), 'date\n2026-04-01\n')
  assert.equal(JSON.parse(await blobs[1].text()).dataKind, 'synthetic')
  assert.equal(removed, 2)
  assert.deepEqual(revoked, ['blob:test-1', 'blob:test-2'])
})

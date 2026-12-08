export function downloadSimulationResult(format, content, dataKind) {
  const prefix = dataKind === 'synthetic' ? 'synthetic-' : ''
  const isCsv = format === 'csv'
  const payload = !isCsv && prefix ? JSON.stringify({ ...JSON.parse(content), dataKind }, null, 2) + '\n' : content
  const blob = new Blob([payload], { type: isCsv ? 'text/csv;charset=utf-8' : 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  try {
    link.href = url
    link.download = prefix + (isCsv ? 'simulation-metrics.csv' : 'simulation-result.json')
    document.body.append(link)
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

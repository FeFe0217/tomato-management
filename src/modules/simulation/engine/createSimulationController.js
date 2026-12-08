export function createSimulationController({ engine, intervalMs = 500, onSnapshot, onStatusChange, onError }) {
  let status = 'ready'
  let timer
  function stop() { clearInterval(timer); timer = undefined }
  function change(next) {
    if (next !== status) { status = next; onStatusChange?.(status) }
  }
  function advance() {
    if (status === 'disposed' || status === 'completed') return
    try {
      const beforeInitialization = status
      if (!engine.getSnapshot()) onSnapshot?.(engine.initialize())
      if (status !== beforeInitialization) return
      const snapshot = engine.step()
      onSnapshot?.(snapshot)
      if (status !== 'disposed' && engine.isComplete()) { stop(); change('completed') }
      return snapshot
    } catch (error) {
      stop()
      change(error.code === 'SIMULATION_COMPLETED' ? 'completed' : 'paused')
      if (error.code !== 'SIMULATION_COMPLETED') onError?.(error)
    }
  }
  return {
    start() {
      if (['disposed', 'running', 'completed'].includes(status)) return
      change('running')
      if (status === 'running') timer = setInterval(advance, intervalMs)
    },
    pause() { if (status === 'running') { stop(); change('paused') } },
    step() {
      if (status === 'disposed' || status === 'completed') return
      stop(); change('paused'); return advance()
    },
    reset() {
      if (status === 'disposed') return
      stop()
      try {
        const snapshot = engine.reset()
        change('ready')
        onSnapshot?.(snapshot)
        return snapshot
      } catch (error) { change('paused'); onError?.(error) }
    },
    dispose() { stop(); change('disposed') },
    getStatus: () => status,
  }
}

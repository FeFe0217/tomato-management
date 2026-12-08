import { SimulationInputError, isCalendarDate } from '../data/index.js'

const types = ['stem', 'leaf', 'flower', 'fruit']
const dayMs = 86400000
const point = (x = 0, y = 0, z = 0) => ({ x, y, z })
const fail = (code, message) => { throw new SimulationInputError(code, message) }

export function createSimulationEngine({ modelConfig, environmentSeries, plantingLayout, initialPlantState } = {}) {
  // Own a copy of each input so callers cannot alter a validated run or its reset.
  modelConfig = structuredClone(modelConfig)
  environmentSeries = structuredClone(environmentSeries)
  plantingLayout = structuredClone(plantingLayout)
  const { thermal: t, photosynthesis: p, allocation, morphology: m, reproduction: r } = modelConfig?.biologicalParameters ?? {}
  const { plantCount, rowCount, rowSpacingCm, plantSpacingCm, originCm } = plantingLayout ?? {}
  const initial = structuredClone(initialPlantState)
  const groundArea = rowSpacingCm * plantSpacingCm / 10000
  let plants, history

  function organ(plant, type, nodeIndex, id, parentOrganId, dryMassG = 0) {
    const entry = { organId: plant.plantId + '-' + id, organType: type, nodeIndex,
      parentOrganId, dryMassG, positionCm: point(), rotationDeg: point(), geometry: {} }
    plant.organs.push(entry)
    return entry
  }

  function node(plant, index, withLeaf = true, stemMass = 0, leafMass = 0) {
    const suffix = 'N' + String(index).padStart(2, '0')
    const previous = plant.organs.find(o => o.organType === 'stem' && o.nodeIndex === index - 1)
    const stem = organ(plant, 'stem', index, 'STEM-' + suffix, previous?.organId ?? null, stemMass)
    if (withLeaf) organ(plant, 'leaf', index, 'LEAF-' + suffix, stem.organId, leafMass)
  }

  function metrics(plant) {
    const initialLength = initial.heightCm / initial.nodeCount
    const nodeHeight = index => Math.min(index, initial.nodeCount) * initialLength +
      Math.max(0, index - initial.nodeCount) * m.internodeLengthCm
    const result = { heightCm: 0, stemDiameterMm: 0, leafCount: 0,
      leafAreaCm2: 0, flowerCount: 0, fruitCount: 0, fruitFreshMassG: 0 }
    for (const o of plant.organs) {
      const i = o.nodeIndex
      o.positionCm = point(0, nodeHeight(i - (o.organType === 'stem' ? 1 : 0)))
      if (o.organType === 'stem') {
        const original = i <= initial.nodeCount
        const stemLength = original ? initialLength : m.internodeLengthCm
        const initialRadius = original ? initial.stemDiameterMm / 2 : 0
        const initialMass = original ? initial.organDryMassG.stem / initial.nodeCount : 0
        const addedArea = stemLength > 0 ?
          100 * (o.dryMassG - initialMass) / (Math.PI * stemLength * m.stemDryMatterDensityGPerCm3) : 0
        const radiusMm = Math.sqrt(initialRadius ** 2 + addedArea)
        o.geometry = { lengthCm: stemLength, radiusMm }
        result.heightCm += stemLength
        result.stemDiameterMm = Math.max(result.stemDiameterMm, radiusMm * 2)
      } else if (o.organType === 'leaf') {
        const original = i <= initial.leafCount
        const initialArea = original ? initial.totalLeafAreaCm2 / initial.leafCount : 0
        const initialMass = original ? initial.organDryMassG.leaf / initial.leafCount : 0
        const areaCm2 = initialArea + (o.dryMassG - initialMass) * m.specificLeafAreaCm2PerG
        const widthCm = Math.sqrt(areaCm2 / (m.leafLengthWidthRatio * m.leafShapeFactor))
        o.rotationDeg = point(0, i * r.phyllotaxisAngleDeg % 360)
        o.geometry = { lengthCm: widthCm * m.leafLengthWidthRatio, widthCm, areaCm2, leafletCount: 5 }
        result.leafAreaCm2 += areaCm2
        result.leafCount++
      } else if (o.organType === 'flower') {
        o.geometry = { diameterCm: r.flowerDiameterCm }
        result.flowerCount++
      } else {
        const freshMassG = o.dryMassG / m.fruitDryMatterFraction
        o.geometry = { freshMassG, diameterCm: Math.cbrt(6 * freshMassG / (Math.PI * m.fruitDensityGPerCm3)),
          maturityStage: Math.min(1, (plant.thermalTime - o.birth) / t.fruitMaturityThermalTimeDegreeDays) }
        result.fruitCount++
        result.fruitFreshMassG += freshMassG
      }
    }
    return result
  }

  function snapshot(environment, nextPlants, nextHistory) {
    const output = nextPlants.map(({ thermalTime, organs, ...plant }) => ({
      ...plant, metrics: metrics({ thermalTime, organs }),
      organs: organs.map(({ birth, ...record }) => record),
    }))
    const sum = key => output.reduce((total, plant) => total + plant.metrics[key], 0)
    const value = { schemaVersion: '1.0.0', dayIndex: nextHistory.length,
      date: environment?.date ?? initial.observationDate,
      environment: environment && { meanTempC: environment.meanTempC, dliMolM2Day: environment.dliMolM2Day },
      plants: output,
      populationMetrics: { plantCount, averageHeightCm: sum('heightCm') / plantCount,
        averageLeafAreaCm2: sum('leafAreaCm2') / plantCount, totalFruitCount: sum('fruitCount'),
        estimatedYieldKg: sum('fruitFreshMassG') / 1000 } }
    const pending = [value]
    while (pending.length) {
      const field = pending.pop()
      if (typeof field === 'number' && !Number.isFinite(field))
        fail('NONFINITE_SIMULATION_OUTPUT', 'Non-finite snapshot value on ' + value.date)
      if (field && typeof field === 'object') {
        for (const child of Object.values(field)) pending.push(child)
      }
    }
    nextHistory.push(structuredClone(value))
    plants = nextPlants
    history = nextHistory
    return structuredClone(value)
  }

  function initialize() {
    if (![plantCount, rowCount].every(Number.isSafeInteger) || rowCount < 1 || rowCount > plantCount ||
        ![rowSpacingCm, plantSpacingCm].every(n => Number.isFinite(n) && n > 0) ||
        !Number.isFinite(groundArea) || groundArea <= 0 || !originCm || !['x', 'y', 'z'].every(key => Number.isFinite(originCm[key]))) fail('INVALID_PLANTING_LAYOUT', 'Invalid layout')
    if (!initial || !Number.isSafeInteger(initial.nodeCount) || initial.nodeCount < 1 ||
        !Number.isInteger(initial.leafCount) || initial.leafCount < 0 || initial.leafCount > initial.nodeCount ||
        ![initial.heightCm, initial.ageDays, initial.stemDiameterMm, initial.totalLeafAreaCm2,
          ...types.map(type => initial.organDryMassG?.[type])].every(n => Number.isFinite(n) && n >= 0) ||
        !isCalendarDate(initial.observationDate) ||
        (initial.leafCount === 0 && (initial.totalLeafAreaCm2 > 0 || initial.organDryMassG.leaf > 0)))
      fail('INVALID_INITIAL_STATE', 'Invalid initial plant')
    if (!t || !p || !m || !r || !allocation?.sinkStrength || ![t.phyllochronDegreeDays, t.fruitSetThermalTimeDegreeDays,
        t.fruitMaturityThermalTimeDegreeDays, p.radiationUseEfficiencyGPerMJ, p.lightExtinctionCoefficient,
        p.parEnergyMJPerMol, m.specificLeafAreaCm2PerG, m.leafLengthWidthRatio, m.leafShapeFactor,
        m.internodeLengthCm, m.stemDryMatterDensityGPerCm3, m.fruitDryMatterFraction, m.fruitDensityGPerCm3,
        r.flowerDiameterCm, ...types.map(type => allocation.sinkStrength[type])].every(n => Number.isFinite(n) && n > 0) ||
        !Number.isFinite(t.baseTemperatureC) || !Number.isSafeInteger(t.firstInflorescenceNodeIndex) ||
        t.firstInflorescenceNodeIndex < 1 || !Number.isSafeInteger(r.flowersPerInflorescence) || r.flowersPerInflorescence < 1 ||
        !Number.isFinite(r.phyllotaxisAngleDeg) || !Number.isFinite(r.fruitSetRate) ||
        !(r.fruitSetRate >= 0 && r.fruitSetRate <= 1) || m.fruitDryMatterFraction > 1)
      fail('INVALID_MODEL_PARAMETERS', 'Invalid simulation parameters')
    if (!Array.isArray(environmentSeries) || !environmentSeries.length) fail('MISSING_DATE', 'Missing environment series')
    const seenDates = new Set()
    for (const [index, record] of environmentSeries.entries()) {
      const row = index + 1
      if (!isCalendarDate(record?.date))
        throw new SimulationInputError('INVALID_DATE', 'Invalid environment date', 'date', row)
      if (seenDates.has(record.date))
        throw new SimulationInputError('DUPLICATE_DATE', 'Duplicate environment date', 'date', row)
      seenDates.add(record.date)
      if (Date.parse(record.date) !== Date.parse(initial.observationDate) + row * dayMs)
        throw new SimulationInputError('MISSING_DATE', 'Environment dates must start the day after initialization and remain consecutive', 'date', row)
      if (!Number.isFinite(record.meanTempC) || record.meanTempC < -273.15)
        throw new SimulationInputError('INVALID_NUMBER', 'Invalid temperature', 'meanTempC', row)
      if (!Number.isFinite(record.dliMolM2Day) || record.dliMolM2Day < 0)
        throw new SimulationInputError('INVALID_NUMBER', 'Invalid DLI', 'dliMolM2Day', row)
    }
    const thermalTime = environmentSeries.reduce((sum, record) =>
      sum + Math.max(0, record.meanTempC - t.baseTemperatureC), 0)
    if (!Number.isFinite(thermalTime) ||
        !Number.isSafeInteger(initial.nodeCount + Math.floor(thermalTime / t.phyllochronDegreeDays)))
      fail('INVALID_MODEL_PARAMETERS', 'Temperature and phyllochron imply a node count outside the safe integer range')
    const columns = Array(rowCount).fill(0)
    const nextPlants = Array.from({ length: plantCount }, (_, i) => {
      const rowIndex = Math.floor(i * rowCount / plantCount)
      const plantIndexInRow = columns[rowIndex]++
      const plant = { plantId: 'P' + String(i + 1).padStart(3, '0'), rowIndex, plantIndexInRow,
        basePositionCm: point(originCm.x + rowIndex * rowSpacingCm, originCm.y, originCm.z + plantIndexInRow * plantSpacingCm),
        thermalTime: 0, organs: [] }
      for (let j = 1; j <= initial.nodeCount; j++)
        node(plant, j, j <= initial.leafCount, initial.organDryMassG.stem / initial.nodeCount, initial.organDryMassG.leaf / initial.leafCount)
      // The input only supplies aggregate reproductive mass. Use one representative organ per type.
      const lastStem = plant.organs.find(o => o.organType === 'stem' && o.nodeIndex === initial.nodeCount)
      for (const type of ['flower', 'fruit']) {
        const mass = initial.organDryMassG[type]
        if (mass === 0) continue
        const entry = organ(plant, type, initial.nodeCount, type === 'flower' ? 'FLOWER-I00-F01' : 'FRUIT-I00-F02', lastStem.organId, mass)
        entry.birth = 0
      }
      return plant
    })
    return snapshot(null, nextPlants, [])
  }

  function step() {
    if (!history) initialize()
    const environment = environmentSeries[history.length - 1]
    if (!environment) fail('SIMULATION_COMPLETED', 'Environment series exhausted')
    const gdd = Math.max(0, environment.meanTempC - t.baseTemperatureC)
    // Reject overflow before advancing any plant so the current day can be retried.
    const dailyBiomass = plants.map((_, i) => {
      const lai = history.at(-1).plants[i].metrics.leafAreaCm2 / (10000 * groundArea)
      const biomass = environment.dliMolM2Day * p.parEnergyMJPerMol * -Math.expm1(-p.lightExtinctionCoefficient * lai) * groundArea * p.radiationUseEfficiencyGPerMJ
      if (!Number.isFinite(biomass)) fail('NONFINITE_SIMULATION_OUTPUT', 'Non-finite biomass on ' + environment.date)
      return biomass
    })
    const nextPlants = structuredClone(plants)
    nextPlants.forEach((plant, i) => {
      const biomass = dailyBiomass[i]
      const oldCount = initial.nodeCount + Math.floor(plant.thermalTime / t.phyllochronDegreeDays)
      plant.thermalTime += gdd
      const newCount = initial.nodeCount + Math.floor(plant.thermalTime / t.phyllochronDegreeDays)
      for (let j = oldCount + 1; j <= newCount; j++) {
        node(plant, j)
        if (j >= t.firstInflorescenceNodeIndex && (j - t.firstInflorescenceNodeIndex) % 3 === 0) {
          const stem = plant.organs.find(o => o.organType === 'stem' && o.nodeIndex === j)
          const cluster = 'I' + String(1 + (j - t.firstInflorescenceNodeIndex) / 3).padStart(2, '0')
          for (let k = 1; k <= r.flowersPerInflorescence; k++) {
            const flower = organ(plant, 'flower', j, 'FLOWER-' + cluster + '-F' + String(k).padStart(2, '0'), stem.organId)
            flower.birth = plant.thermalTime
          }
        }
      }
      for (const flower of plant.organs.filter(o => o.organType === 'flower' && plant.thermalTime - o.birth >= t.fruitSetThermalTimeDegreeDays)) {
        const sequence = Number(flower.organId.split('-F').at(-1))
        if (sequence <= Math.round(r.flowersPerInflorescence * r.fruitSetRate)) {
          const fruit = organ(plant, 'fruit', flower.nodeIndex, flower.organId.slice(plant.plantId.length + 1).replace('FLOWER', 'FRUIT'), flower.parentOrganId, flower.dryMassG)
          fruit.birth = plant.thermalTime
          plant.organs.splice(plant.organs.indexOf(flower), 1)
        }
      }
      const sinks = allocation.sinkStrength
      // Normalize against an active sink first to keep the sum finite.
      const activeScale = plant.organs.reduce((max, o) => Math.max(max, sinks[o.organType]), 0)
      const total = plant.organs.reduce((sum, o) => sum + sinks[o.organType] / activeScale, 0)
      for (const o of plant.organs) o.dryMassG += biomass * ((sinks[o.organType] / activeScale) / total)
    })
    return snapshot(environment, nextPlants, history)
  }

  return { initialize, step, reset: initialize, getSnapshot: () => structuredClone(history?.at(-1)),
    getHistory: () => structuredClone(history ?? []), isComplete: () => Boolean(history && history.length > environmentSeries.length) }
}

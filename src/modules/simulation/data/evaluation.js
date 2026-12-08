import { compareObservationData, isCalendarDate, SimulationInputError } from './index.js'

const fail = (code, message) => { throw new SimulationInputError(code, message) }
const text = value => typeof value === 'string' && value.trim() === value && value.length > 0
const validId = value => text(value) && !/[\u0000-\u001f\u007f]/.test(value)

export function evaluateObservationRows(observations, result, context) {
  const observation = context?.observation
  const simulation = context?.simulation
  if (!observation || !simulation)
    fail('MISSING_COMPARISON_CONTEXT', '缺少观测和仿真的比较上下文 JSON。')
  if (!['observed', 'synthetic'].includes(observation.dataKind) ||
      !['user-supplied', 'synthetic'].includes(result?.dataKind) || simulation.dataKind !== result.dataKind)
    fail('INVALID_COMPARISON_KIND', '请明确声明观测和仿真的数据类型，仿真声明须与结果一致。')
  const synthetic = result.dataKind === 'synthetic'
  if ((observation.dataKind === 'synthetic') !== synthetic)
    fail('INCOMPATIBLE_COMPARISON_KIND', '合成仿真与真实观测不可比较。')
  if (!(synthetic ? ['synthetic'] : ['winter', 'summer']).includes(observation.season) ||
      observation.season !== simulation.season ||
      !text(observation.batch) || observation.batch !== simulation.batch)
    fail('INCOMPATIBLE_COMPARISON_BATCH', '比较要求双方的季节和已核实实验批次一致。')
  if (observation.level !== 'plant' || simulation.level !== 'plant')
    fail('INCOMPATIBLE_COMPARISON_LEVEL', '比较要求双方均为逐株记录。')
  if (observation.units !== 'simulation-contract-v1' || simulation.units !== observation.units)
    fail('INCOMPATIBLE_COMPARISON_UNITS', '比较要求双方均已核实并使用仿真接口规定的指标单位。')
  if (!text(observation.plantIdentity) || observation.plantIdentity !== simulation.plantIdentity)
    fail('INCOMPATIBLE_COMPARISON_PLANTS', '比较要求双方声明相同的已核实植株编号体系。')

  if (!Array.isArray(result.history) || !result.history.length)
    fail('INVALID_COMPARISON_HISTORY', '仿真历史不能为空。')
  const dates = new Set()
  for (const { date, plants } of result.history) {
    if (!isCalendarDate(date) || !Array.isArray(plants) || plants.some(plant => !validId(plant?.plantId)))
      fail('INVALID_COMPARISON_HISTORY', '仿真历史包含无效日期或植株编号。')
    if (dates.has(date) || new Set(plants.map(plant => plant.plantId)).size !== plants.length)
      fail('DUPLICATE_SIMULATION_RECORD', '仿真历史有重复日期或同日重复植株编号。')
    dates.add(date)
  }
  const records = new Set()
  for (const { date, plantId } of observations) {
    if (!isCalendarDate(date) || !validId(plantId))
      fail('INVALID_COMPARISON_OBSERVATION', '观测包含无效日期或植株编号。')
    const key = JSON.stringify([date, plantId])
    if (records.has(key)) fail('DUPLICATE_OBSERVATION_RECORD', '观测有同日重复植株记录。')
    records.add(key)
  }
  return compareObservationData(observations, result.history)
}

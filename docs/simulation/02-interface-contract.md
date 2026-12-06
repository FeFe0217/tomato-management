
# 设施番茄三维生长模拟：正式接口规范

版本：v1.1

状态：正式开发接口基线

本文件规定算法模块、数据模块和三维渲染模块之间的共同接口。所有开发人员必须遵守。

## 1. 全局约定

### 1.1 命名

- JavaScript对象字段：camelCase
- CSV字段：snake_case
- 日期：YYYY-MM-DD
- 器官类型：stem、leaf、flower、fruit

### 1.2 单位

| 数据 | 单位 |
|---|---|
| 温度 | ℃ |
| DLI | mol·m-2·day-1 |
| 株高、器官长度 | cm |
| 茎粗、茎半径 | mm |
| 叶面积 | cm2 |
| 干物质、鲜重 | g |
| 植株基部坐标 | cm |
| 器官旋转角 | degree |

仿真算法统一使用厘米等生物学单位。Three.js世界坐标统一使用米。

### 1.3 数据原则

- 仿真结果必须是普通JSON可序列化对象。
- 算法不得返回Three.js对象。
- 所有植株使用唯一plantId。
- 所有器官使用稳定organId。
- 环境数据由所有植株共享。
- 每株植株具有独立生长状态。
- 相同初始状态和环境数据必须产生可复现的结果。

## 2. 环境数据输入

文件：environment.csv

字段：

| 字段 | 类型 | 单位 |
|---|---|---|
| date | string | YYYY-MM-DD |
| mean_temp_c | number | ℃ |
| dli_mol_m2_day | number | mol·m-2·day-1 |

示例：

```csv
date,mean_temp_c,dli_mol_m2_day
2026-04-01,23.4,16.2
2026-04-02,24.1,17.5
2026-04-03,25.0,18.1
```

解析后转换为：

```javascript
{
  date: "2026-04-01",
  meanTempC: 23.4,
  dliMolM2Day: 16.2
}
```

规定：

- 每日一行。
- 日期必须升序排列。
- 不允许重复日期。
- 日期必须连续，不允许缺日。
- 温度必须为有效数值。
- DLI必须为大于或等于0的有效数值。
- 不允许空白环境值。
- 文件采用UTF-8编码，允许BOM。
- 不进行自动插值。
- 第一条环境记录必须是初始植株观测日期的下一天。

接口类型：

```typescript
type EnvironmentRecord = {
  date: string
  meanTempC: number
  dliMolM2Day: number
}
```

## 3. 初始植株状态接口

文件：initial-plant-state.json

```json
{
  "observationDate": "2026-03-31",
  "ageDays": 25,
  "heightCm": 12,
  "stemDiameterMm": 3,
  "nodeCount": 4,
  "leafCount": 4,
  "totalLeafAreaCm2": 80,
  "organDryMassG": {
    "stem": 0.8,
    "leaf": 1.2,
    "flower": 0,
    "fruit": 0
  }
}
```

以上数值仅用于演示，不能作为真实番茄实验参数。

字段：

| 字段 | 类型 | 单位 |
|---|---|---|
| observationDate | string | 日期 |
| ageDays | number | day |
| heightCm | number | cm |
| stemDiameterMm | number | mm |
| nodeCount | integer | 个 |
| leafCount | integer | 片 |
| totalLeafAreaCm2 | number | cm2 |
| organDryMassG.stem | number | g |
| organDryMassG.leaf | number | g |
| organDryMassG.flower | number | g |
| organDryMassG.fruit | number | g |

初始器官拓扑和几何形态由算法模块根据初始状态及形态参数建立。

系统默认将初始模板复制给每株番茄。每株植株随后独立更新状态，不人为增加随机差异。

## 4. 种植布局接口

```json
{
  "plantCount": 120,
  "rowCount": 6,
  "rowSpacingCm": 100,
  "plantSpacingCm": 40,
  "originCm": {
    "x": 50,
    "y": 0,
    "z": 50
  }
}
```

字段：

| 字段 | 类型 | 单位 |
|---|---|---|
| plantCount | integer | 株 |
| rowCount | integer | 行 |
| rowSpacingCm | number | cm |
| plantSpacingCm | number | cm |
| originCm | object | cm |

要求：

- plantCount必须大于0。
- rowCount必须大于0且不大于plantCount。
- 间距必须大于0。
- originCm必须提供x、y、z。

植株按照行优先顺序排列。

每株编号：

P001、P002、P003……

植株采用均匀分配到各行的方式。

```javascript
rowIndex = Math.floor(plantIndex * rowCount / plantCount)

columnIndex = 当前rowIndex中此前已分配的植株数量
```

实现时使用rowCounts数组记录各行已分配数量：

1. 初始化长度为rowCount的全0数组。
2. 按plantIndex从0开始遍历。
3. 计算rowIndex。
4. columnIndex取rowCounts[rowIndex]。
5. 对应行计数加1。

保证每株只分配一次，且所有行均匀分布。

每株基部坐标：

```javascript
x = originCm.x + rowIndex * rowSpacingCm

y = originCm.y

z = originCm.z + columnIndex * plantSpacingCm
```

rowIndex和columnIndex从0开始。

## 5. 模型参数接口

调用时：

```javascript
modelConfig = {
  biologicalParameters
}
```

参数文件结构和来源规范见03-data-and-parameters.md。

算法不得从页面组件直接读取参数。

## 6. 生长仿真内核接口

文件：

src/modules/simulation/engine/createSimulationEngine.js

唯一初始化入口：

```javascript
createSimulationEngine({
  modelConfig,
  environmentSeries,
  plantingLayout,
  initialPlantState
})
```

返回engine对象。

必须实现：

| 方法 | 输入 | 返回 |
|---|---|---|
| initialize() | 无 | 初始SimulationSnapshot |
| step() | 无 | 下一日SimulationSnapshot |
| getSnapshot() | 无 | 当前SimulationSnapshot |
| getHistory() | 无 | SimulationSnapshot数组 |
| reset() | 无 | 初始SimulationSnapshot |

### 时间规则

- dayIndex=0表示初始状态。
- 初始日期为initialPlantState.observationDate。
- 第一条环境记录为初始日期的下一天。
- step()每次推进一天。
- 每次推进日期与环境CSV对应。
- getHistory()包含dayIndex=0的初始状态。
- reset()恢复全部植株的初始状态。
- 环境数据耗尽后仿真完成。
- 完成后继续调用step()必须产生SIMULATION_COMPLETED错误。

### 初始化检查

initialize()必须检查：

- 四类输入是否完整。
- 环境数据日期是否连续。
- 初始日期和第一条环境数据是否匹配。
- 种植布局是否有效。
- 生物学参数是否完整。
- 初始状态数值是否有效。

不合法时抛出SimulationInputError，不允许静默使用错误数据。

## 7. 仿真结果接口

统一类型：SimulationSnapshot

```javascript
{
  schemaVersion: "1.0.0",

  dayIndex: 0,

  date: "2026-03-31",

  environment: null,

  populationMetrics: {
    plantCount: 120,
    averageHeightCm: 12,
    averageLeafAreaCm2: 80,
    totalFruitCount: 0,
    estimatedYieldKg: 0
  },

  plants: []
}
```

初始快照environment为null。从第一天计算完成后，environment才包含真实输入记录。

### 7.1 environment

```javascript
{
  meanTempC: 23.4,
  dliMolM2Day: 16.2
}
```

### 7.2 populationMetrics

| 字段 | 含义 |
|---|---|
| plantCount | 植株总数 |
| averageHeightCm | 群体平均株高 |
| averageLeafAreaCm2 | 单株平均叶面积 |
| totalFruitCount | 群体果实总数 |
| estimatedYieldKg | 群体预计果实鲜重总量，单位kg |

estimatedYieldKg：

所有植株fruitFreshMassG之和除以1000。

平均株高和平均叶面积均按当前全部植株计算。

### 7.3 单株plant对象

```javascript
{
  plantId: "P001",

  rowIndex: 0,

  plantIndexInRow: 0,

  basePositionCm: {
    x: 50,
    y: 0,
    z: 50
  },

  metrics: {
    heightCm: 12,
    stemDiameterMm: 3,
    leafCount: 4,
    leafAreaCm2: 80,
    flowerCount: 0,
    fruitCount: 0,
    fruitFreshMassG: 0
  },

  organs: []
}
```

metrics字段：

- heightCm
- stemDiameterMm
- leafCount
- leafAreaCm2
- flowerCount
- fruitCount
- fruitFreshMassG

所有数值必须与该株的器官数据保持一致。

### 7.4 单个organ对象

统一结构：

```javascript
{
  organId: "P001-LEAF-N01",

  organType: "leaf",

  parentOrganId: "P001-STEM-N01",

  nodeIndex: 1,

  dryMassG: 0.8,

  positionCm: {
    x: 0,
    y: 10,
    z: 0
  },

  rotationDeg: {
    x: 0,
    y: 45,
    z: 30
  },

  geometry: {
    lengthCm: 12,
    widthCm: 6,
    areaCm2: 60,
    leafletCount: 5
  }
}
```

通用字段：

- organId：全生命周期保持稳定。
- organType：stem、leaf、flower、fruit。
- parentOrganId：父器官编号；根器官为null。
- nodeIndex：所属节点；不适用时为null。
- dryMassG：器官干物质量。
- positionCm：器官附着点或茎段起点，相对植株基部。
- rotationDeg：局部XYZ欧拉旋转角度。
- geometry：器官类型对应的几何参数。

### 7.5 各器官geometry具体规定

茎stem：

```javascript
{
  lengthCm: 5,
  radiusMm: 2
}
```

叶leaf：

```javascript
{
  lengthCm: 12,
  widthCm: 6,
  areaCm2: 60,
  leafletCount: 5
}
```

花flower：

```javascript
{
  diameterCm: 1.5
}
```

果fruit：

```javascript
{
  diameterCm: 3,
  freshMassG: 12,
  maturityStage: 0.2
}
```

以上仅为几何字段示例，不是模型参数。

maturityStage范围为0到1。

器官ID示例：

- 茎：P001-STEM-N01
- 叶：P001-LEAF-N01
- 花：P001-FLOWER-I01-F01
- 果：P001-FRUIT-I01-F01

已有器官ID不得因每日生长而改变。

新增器官生成新ID。

## 8. 仿真控制接口

文件：

src/modules/simulation/engine/createSimulationController.js

```javascript
createSimulationController({
  engine,
  intervalMs: 500,
  onSnapshot,
  onStatusChange,
  onError
})
```

返回：

- start()
- pause()
- step()
- reset()
- dispose()
- getStatus()

状态取值：

- ready
- running
- paused
- completed
- disposed

规则：

start()：按intervalMs连续推进，每次推进一天。

pause()：停止连续运行。

step()：停止自动播放并单独推进一天。

reset()：停止运行并恢复初始状态。

dispose()：清除计时器和运行资源。

getStatus()：返回当前状态。

onSnapshot(snapshot)：每次初始化、推进或重置后调用。

onStatusChange(status)：运行状态变化时调用。

onError(error)：发生计算错误时调用。

环境数据耗尽时自动停止并设置completed。

dispose后不允许继续运行。

## 9. 数据模块接口

文件：

src/modules/simulation/data/

### 环境数据

```javascript
parseEnvironmentCsv(file)
```

返回Promise<EnvironmentRecord[]>。

### 真实观测数据

```javascript
parseObservationCsv(file)
```

返回Promise<ObservationRecord[]>。

### 数据对比

```javascript
compareObservationData(observations, history)
```

返回逐日期、逐植株的实测与模拟结果对比。

### CSV导出

```javascript
exportMetricsCsv(history)
```

导出每日群体指标。

### JSON导出

```javascript
exportSimulationJson(result)
```

导出完整仿真过程。

导出通过浏览器下载完成。

## 10. 错误处理接口

数据输入和参数验证错误统一使用：

```javascript
{
  name: "SimulationInputError",
  code: "INVALID_ENVIRONMENT_DATE",
  message: "环境数据日期不连续",
  field: "date",
  rowNumber: 3
}
```

code必须能够区分错误类型。

至少支持：

- INVALID_CSV_HEADER
- INVALID_NUMBER
- INVALID_DATE
- DUPLICATE_DATE
- MISSING_DATE
- INVALID_INITIAL_STATE
- INVALID_PLANTING_LAYOUT
- INVALID_MODEL_PARAMETERS
- SIMULATION_COMPLETED

rowNumber或field不适用时允许为null。

## 11. 共同开发规则

算法模块负责产生完整SimulationSnapshot。

渲染模块只消费SimulationSnapshot。

渲染模块不重新计算生物学指标。

算法模块不引用Three.js。

Vue页面不直接实现生长公式。

任何共同接口变化必须更新本文件。

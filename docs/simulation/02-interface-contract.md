# 设施番茄三维生长模拟：接口规范

版本：v1.0

## 一、统一单位

- 温度：摄氏度。
- 光积分：mol/m2/day。
- 株高：cm。
- 茎粗：mm。
- 叶面积：cm2。
- 干物质：g。
- 果实鲜重：g。
- 器官位置：cm。
- 器官旋转：degree。
- 日期：YYYY-MM-DD。

JavaScript对象使用camelCase。
CSV字段使用snake_case。

## 二、环境CSV

字段：

| 字段 | 类型 | 单位 |
|---|---|---|
| date | string | YYYY-MM-DD |
| mean_temp_c | number | 摄氏度 |
| dli_mol_m2_day | number | mol/m2/day |

每日一行，日期升序，不允许重复。

## 三、初始植株状态

字段：

- ageDays
- heightCm
- stemDiameterMm
- nodeCount
- leafCount
- totalLeafAreaCm2
- organDryMassG.stem
- organDryMassG.leaf
- organDryMassG.flower
- organDryMassG.fruit

## 四、种植布局

字段：

- plantCount
- rowCount
- rowSpacingCm
- plantSpacingCm

plantId统一使用P001、P002等格式。

## 五、生物学参数

分为：

### thermal

- baseTemperatureC
- phyllochronDegreeDays
- firstInflorescenceNodeIndex
- fruitSetThermalTimeDegreeDays
- fruitMaturityThermalTimeDegreeDays

### photosynthesis

- radiationUseEfficiencyGPerMJ
- lightExtinctionCoefficient
- parEnergyMJPerMol

### allocation

- sinkStrength.stem
- sinkStrength.leaf
- sinkStrength.flower
- sinkStrength.fruit

### morphology

- specificLeafAreaCm2PerG
- leafLengthWidthRatio
- leafShapeFactor
- internodeLengthCm
- stemDryMatterDensityGPerCm3
- fruitDryMatterFraction
- fruitDensityGPerCm3

### reproduction

- flowersPerInflorescence
- fruitSetRate
- flowerDiameterCm
- phyllotaxisAngleDeg

每个参数必须记录数值、单位和来源。

## 六、仿真内核接口

createSimulationEngine({
  modelConfig,
  environmentSeries,
  plantingLayout,
  initialPlantState
})

返回：

- initialize()
- step()
- getSnapshot()
- getHistory()
- reset()

step()每次推进一天。

## 七、仿真控制接口

createSimulationController({
  engine,
  intervalMs,
  onSnapshot,
  onStatusChange
})

提供：

- start()
- pause()
- step()
- reset()
- dispose()

## 八、仿真结果接口

SimulationSnapshot包含：

- schemaVersion
- dayIndex
- date
- environment
- populationMetrics
- plants

populationMetrics：

- averageHeightCm
- averageLeafAreaCm2
- totalFruitCount
- estimatedYieldKg

plants每株包含：

- plantId
- metrics
- organs

metrics：

- heightCm
- stemDiameterMm
- leafCount
- leafAreaCm2
- flowerCount
- fruitCount
- fruitFreshMassG

每个organ包含：

- organId
- organType
- parentOrganId
- nodeIndex
- dryMassG
- positionCm
- rotationDeg
- geometry

organType：

- stem
- leaf
- flower
- fruit

geometry根据器官类型提供长度、宽度、面积、直径等参数。

## 九、数据模块接口

parseEnvironmentCsv(file)

返回EnvironmentRecord数组。

parseObservationCsv(file)

返回ObservationRecord数组。

exportMetricsCsv(history)

导出每日群体指标CSV。

exportSimulationJson(result)

导出完整仿真JSON。

真实观测数据按date和plantId匹配仿真结果。

## 十、三维渲染接口

createGreenhouseScene(container)

createTomatoPlant(plantState)

updateTomatoPlant(plantMesh, plantState)

三维渲染器根据算法输出的器官数据创建和更新模型。

厘米转换为米后传入Three.js世界坐标。

## 十一、接口变更

所有字段变更必须同步更新本文件。

不得擅自修改双方依赖的接口。
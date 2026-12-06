
# 设施番茄三维生长模拟：数据与生物学参数规范

版本：v1.1

## 一、运行必需数据

系统运行需要：

1. 每日平均温度。
2. 每日DLI。
3. 初始幼苗状态。
4. 温室种植布局。
5. 生物学模型参数。

演示数据和真实数据必须明确区分。

## 二、环境数据

文件：environment.csv

```csv
date,mean_temp_c,dli_mol_m2_day
2026-04-01,23.4,16.2
2026-04-02,24.1,17.5
```

每日一行。

DLI单位：mol·m-2·day-1。

环境数据接口不直接接收lux。

PPFD必须先按采样时间积分转换成DLI。

lux需要根据光谱和传感器信息转换，不能直接作为DLI。

环境CSV日期必须连续，不允许自动填补缺失数据。

## 三、初始植株数据

文件：initial-plant-state.json

记录：

- observationDate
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

初始数据是仿真第0天的状态。

初始器官拓扑和几何由算法模块根据这些汇总指标和形态参数生成。

## 四、种植布局

文件：greenhouse-layout.json

记录：

- plantCount
- rowCount
- rowSpacingCm
- plantSpacingCm
- originCm

具体结构以02-interface-contract.md为准。

## 五、生物学参数文件

文件：

biological-parameters.json

统一结构：

```json
{
  "schemaVersion": "1.0.0",
  "modelId": "tomato-fspm-simplified",
  "modelVersion": "1.0.0",

  "thermal": {
    "baseTemperatureC": 0,
    "phyllochronDegreeDays": 0,
    "firstInflorescenceNodeIndex": 0,
    "fruitSetThermalTimeDegreeDays": 0,
    "fruitMaturityThermalTimeDegreeDays": 0
  },

  "photosynthesis": {
    "radiationUseEfficiencyGPerMJ": 0,
    "lightExtinctionCoefficient": 0,
    "parEnergyMJPerMol": 0
  },

  "allocation": {
    "sinkStrength": {
      "stem": 0,
      "leaf": 0,
      "flower": 0,
      "fruit": 0
    }
  },

  "morphology": {
    "specificLeafAreaCm2PerG": 0,
    "leafLengthWidthRatio": 0,
    "leafShapeFactor": 0,
    "internodeLengthCm": 0,
    "stemDryMatterDensityGPerCm3": 0,
    "fruitDryMatterFraction": 0,
    "fruitDensityGPerCm3": 0
  },

  "reproduction": {
    "flowersPerInflorescence": 0,
    "fruitSetRate": 0,
    "flowerDiameterCm": 0,
    "phyllotaxisAngleDeg": 0
  },

  "parameterSources": {
    "thermal.baseTemperatureC": {
      "sourceType": "literature",
      "reference": "文献作者、年份、标题或DOI",
      "note": "参数依据说明"
    }
  }
}
```

以上0仅用于说明JSON结构，不能作为实际模型参数。

### 参数分组

温度参数：

- baseTemperatureC
- phyllochronDegreeDays
- firstInflorescenceNodeIndex
- fruitSetThermalTimeDegreeDays
- fruitMaturityThermalTimeDegreeDays

光合参数：

- radiationUseEfficiencyGPerMJ
- lightExtinctionCoefficient
- parEnergyMJPerMol

源库分配：

- sinkStrength.stem
- sinkStrength.leaf
- sinkStrength.flower
- sinkStrength.fruit

形态参数：

- specificLeafAreaCm2PerG
- leafLengthWidthRatio
- leafShapeFactor
- internodeLengthCm
- stemDryMatterDensityGPerCm3
- fruitDryMatterFraction
- fruitDensityGPerCm3

生殖参数：

- flowersPerInflorescence
- fruitSetRate
- flowerDiameterCm
- phyllotaxisAngleDeg

### 参数来源记录

每个参数必须记录来源。

sourceType允许：

- literature
- measured
- estimated

文献参数填写文献出处。

实测参数填写数据来源。

估算参数说明估算依据和计算方式。

没有来源的参数不能作为正式研究参数。

具体参数数值、文献筛选和算法内部使用方式由算法模块负责人独立确定，不需要前端负责人逐项审批。

## 六、最低模型计算要求

模型必须实现：

1. 温度积温控制生长和发育。
2. 叶面积影响LAI。
3. LAI影响冠层光截获。
4. DLI和光截获决定干物质生产。
5. 干物质按照器官汇强分配。
6. 器官干物质转换为几何形态。
7. 新叶面积影响后续日期的光截获。
8. 茎、叶、花、果实的生长状态能够输出。

基本计算关系：

```text
GDD = max(0, meanTempC - baseTemperatureC)

LAI = totalLeafAreaM2 / groundAreaM2

fIPAR = 1 - exp(-lightExtinctionCoefficient * LAI)

APAR = DLI * parEnergyMJPerMol * fIPAR * groundAreaM2

dailyBiomassG = radiationUseEfficiencyGPerMJ * APAR

organBiomassG = dailyBiomassG * organSinkStrength / totalSinkStrength

leafAreaCm2 = leafDryMassG * specificLeafAreaCm2PerG

fruitFreshMassG = fruitDryMassG / fruitDryMatterFraction
```

果实近似球体时：

```text
fruitVolumeCm3 = fruitFreshMassG / fruitDensityGPerCm3

fruitDiameterCm = cubeRoot(6 * fruitVolumeCm3 / PI)
```

以上为统一的简化计算框架。

允许算法模块内部加入生育阶段相关的汇强修正，但不得破坏共同输出接口。

默认水分和养分供应充足，不增加水肥胁迫模拟。

## 七、真实番茄观测数据

文件：observation.csv

```csv
date,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g
```

每行对应某株番茄在某一天的实测记录。

字段规则：

- date：必须填写。
- plant_id：必须填写。
- 其他测量字段允许留空。
- 空白数值解析为null。
- 有数值时必须为有效数字。
- plant_id与仿真植株编号对应。
- 不匹配的植株记录标记为未匹配，不静默删除。

真实数据用于比较仿真和实测结果。

比较内容：

- 株高
- 茎粗
- 节数
- 叶片数量
- 叶面积
- 花数量
- 果实数量
- 果实鲜重

本系统的该项功能是数据导入和模型结果校验，不包含自动机器学习训练或自动参数拟合。

## 八、结果数据

每日群体指标导出CSV。

完整器官和植株状态导出JSON。

保存模型参数、初始状态、环境输入和每日结果，确保同一输入能够复现仿真过程。

## 九、演示数据要求

演示环境数据仅用于功能测试。

演示初始状态仅用于模型启动测试。

不能把演示数据作为真实观测结果或正式模型参数。

## 十、数据比较结果和导出结构

### 10.1 真实数据对比结果

compareObservationData(observations, history)

每条结果结构：

```javascript
{
  date: "2026-04-01",
  plantId: "P001",
  matched: true,

  metrics: {
    heightCm: {
      observed: 15,
      simulated: 14.5,
      absoluteError: 0.5
    },
    stemDiameterMm: {
      observed: 3.2,
      simulated: 3.1,
      absoluteError: 0.1
    }
  }
}
```

实际结果必须包含全部八项观测指标。

观测值或模拟值缺失时，对应值和absoluteError均为null。

没有匹配到同一日期和plantId时，matched为false。

absoluteError = abs(observed - simulated)。

### 10.2 每日指标CSV

文件名：simulation-metrics.csv

固定表头：

```csv
date,day_index,mean_temp_c,dli_mol_m2_day,plant_count,average_height_cm,average_leaf_area_cm2,total_fruit_count,estimated_yield_kg
```

每行代表一个仿真日。

第0天的环境字段留空。

### 10.3 完整仿真JSON

文件名：simulation-result.json

顶层结构：

```javascript
{
  schemaVersion: "1.0.0",
  modelId: "tomato-fspm-simplified",
  modelVersion: "1.0.0",
  initialPlantState: {},
  plantingLayout: {},
  biologicalParameters: {},
  environmentSeries: [],
  history: []
}
```

history包含第0天初始状态及全部仿真日的SimulationSnapshot。

导出文件必须能够用于复现同一仿真过程。

### 10.4 数据处理范围

本系统实现真实观测数据导入、仿真结果匹配和指标误差计算。

不增加自动机器学习训练和自动参数拟合功能。

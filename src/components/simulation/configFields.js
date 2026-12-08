export const initialFields = [
  ['observationDate', '仿真开始日期', 'date'], ['ageDays', '苗龄 · 天'],
  ['heightCm', '初始株高 · cm'], ['stemDiameterMm', '初始茎粗 · mm'],
  ['nodeCount', '节数'], ['leafCount', '初始叶片数'], ['totalLeafAreaCm2', '总叶面积 · cm²'],
  ['organDryMassG.stem', '茎干重 · g'], ['organDryMassG.leaf', '叶干重 · g'],
  ['organDryMassG.flower', '花干重 · g'], ['organDryMassG.fruit', '果干重 · g'],
]
export const layoutFields = [
  ['plantCount','植株总数',1], ['rowCount','种植行数',1],
  ['plantSpacingCm','株间距 · cm','any'], ['rowSpacingCm','行间距 · cm','any'],
  ['originCm.x','起点 X · cm','any'], ['originCm.y','起点 Y · cm','any'], ['originCm.z','起点 Z · cm','any'],
]
export const modelFields = [
  ['thermal.baseTemperatureC','基温 · ℃'],
  ['thermal.phyllochronDegreeDays','出叶积温'],
  ['thermal.firstInflorescenceNodeIndex','首花序节位'],
  ['thermal.fruitSetThermalTimeDegreeDays','坐果积温'],
  ['thermal.fruitMaturityThermalTimeDegreeDays','成熟积温'],
  ['photosynthesis.radiationUseEfficiencyGPerMJ','辐射利用效率 · g/MJ'],
  ['photosynthesis.lightExtinctionCoefficient','消光系数'],
  ['photosynthesis.parEnergyMJPerMol','PAR 能量 · MJ/mol'],
  ['allocation.sinkStrength.stem','茎汇强'], ['allocation.sinkStrength.leaf','叶汇强'],
  ['allocation.sinkStrength.flower','花汇强'], ['allocation.sinkStrength.fruit','果汇强'],
  ['morphology.specificLeafAreaCm2PerG','比叶面积 · cm²/g'],
  ['morphology.leafLengthWidthRatio','叶长宽比'], ['morphology.leafShapeFactor','叶形系数'],
  ['morphology.internodeLengthCm','节间长度 · cm'], ['morphology.stemDryMatterDensityGPerCm3','茎干物质密度 · g/cm³'],
  ['morphology.fruitDryMatterFraction','果实干物质比例'], ['morphology.fruitDensityGPerCm3','果实密度 · g/cm³'],
  ['reproduction.flowersPerInflorescence','每花序花数'], ['reproduction.fruitSetRate','坐果率'],
  ['reproduction.flowerDiameterCm','花径 · cm'], ['reproduction.phyllotaxisAngleDeg','叶序角 · °'],
]

# 璁炬柦鐣寗涓夌淮鐢熼暱妯℃嫙锛氭暟鎹笌鐢熺墿瀛﹀弬鏁拌鑼?
鐗堟湰锛歷1.1

## 涓€銆佽繍琛屽繀闇€鏁版嵁

绯荤粺杩愯闇€瑕侊細

1. 姣忔棩骞冲潎娓╁害銆?2. 姣忔棩DLI銆?3. 鍒濆骞艰嫍鐘舵€併€?4. 娓╁绉嶆甯冨眬銆?5. 鐢熺墿瀛︽ā鍨嬪弬鏁般€?
婕旂ず鏁版嵁鍜岀湡瀹炴暟鎹繀椤绘槑纭尯鍒嗐€?
## 浜屻€佺幆澧冩暟鎹?
鏂囦欢锛歟nvironment.csv

```csv
date,mean_temp_c,dli_mol_m2_day
2026-04-01,23.4,16.2
2026-04-02,24.1,17.5
```

姣忔棩涓€琛屻€?
DLI涓簃ol路m-2路day-1銆?
鐜鏁版嵁鎺ュ彛涓嶇洿鎺ユ帴鍙條ux銆?
PPFD蹇呴』鍏堟寜閲囨牱鏃堕棿绉垎杞崲鎴怐LI銆?
鐜CSV鏃ユ湡蹇呴』杩炵画锛屼笉鍏佽鑷姩濉ˉ缂哄け鏁版嵁銆?
## 涓夈€佸垵濮嬫鏍暟鎹?
鏂囦欢锛歩nitial-plant-state.json

璁板綍锛?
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

鍒濆鏁版嵁鏄豢鐪熺0澶╃殑鐘舵€併€?
鍒濆鍣ㄥ畼鎷撴墤鍜屽嚑浣曠敱绠楁硶妯″潡鏍规嵁杩欎簺姹囨€绘寚鏍囧拰褰㈡€佸弬鏁扮敓鎴愩€?
## 鍥涖€佺妞嶅竷灞€

鏂囦欢锛歡reenhouse-layout.json

璁板綍锛?
- plantCount
- rowCount
- rowSpacingCm
- plantSpacingCm
- originCm

鍏蜂綋缁撴瀯浠?2-interface-contract.md涓哄噯銆?
## 浜斻€佺敓鐗╁鍙傛暟鏂囦欢

鏂囦欢锛?
biological-parameters.json

缁熶竴缁撴瀯锛?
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
      "reference": "鏂囩尞浣滆€呫€佸勾浠姐€佹爣棰樻垨DOI",
      "note": "鍙傛暟渚濇嵁璇存槑"
    }
  }
}
```

浠ヤ笂0浠呯敤浜庤鏄嶫SON缁撴瀯锛屼笉鑳戒綔涓哄疄闄呮ā鍨嬪弬鏁般€?
### 鍙傛暟鍒嗙粍

娓╁害鍙傛暟锛?
- baseTemperatureC
- phyllochronDegreeDays
- firstInflorescenceNodeIndex
- fruitSetThermalTimeDegreeDays
- fruitMaturityThermalTimeDegreeDays

鍏夊悎鍙傛暟锛?
- radiationUseEfficiencyGPerMJ
- lightExtinctionCoefficient
- parEnergyMJPerMol

婧愬簱鍒嗛厤锛?
- sinkStrength.stem
- sinkStrength.leaf
- sinkStrength.flower
- sinkStrength.fruit

褰㈡€佸弬鏁帮細

- specificLeafAreaCm2PerG
- leafLengthWidthRatio
- leafShapeFactor
- internodeLengthCm
- stemDryMatterDensityGPerCm3
- fruitDryMatterFraction
- fruitDensityGPerCm3

鐢熸畺鍙傛暟锛?
- flowersPerInflorescence
- fruitSetRate
- flowerDiameterCm
- phyllotaxisAngleDeg

### 鍙傛暟鏉ユ簮璁板綍

姣忎釜鍙傛暟蹇呴』璁板綍鏉ユ簮銆?
sourceType鍏佽锛?
- literature
- measured
- estimated

鏂囩尞鍙傛暟濉啓鏂囩尞鍑哄銆?
瀹炴祴鍙傛暟濉啓鏁版嵁鏉ユ簮銆?
浼扮畻鍙傛暟璇存槑浼扮畻渚濇嵁鍜岃绠楁柟寮忋€?
娌℃湁鏉ユ簮鐨勫弬鏁颁笉鑳戒綔涓烘寮忕爺绌跺弬鏁般€?
鍏蜂綋鍙傛暟鏁板€笺€佹枃鐚瓫閫夊拰绠楁硶鍐呴儴浣跨敤鏂瑰紡鐢辩畻娉曟ā鍧楄礋璐ｄ汉鐙珛纭畾锛屼笉闇€瑕佸墠绔礋璐ｄ汉閫愰」瀹℃壒銆?
## 鍏€佹渶浣庢ā鍨嬭绠楄姹?
妯″瀷蹇呴』瀹炵幇锛?
1. 娓╁害绉俯鎺у埗鐢熼暱鍜屽彂鑲层€?2. 鍙堕潰绉奖鍝峀AI銆?3. LAI褰卞搷鍐犲眰鍏夋埅鑾枫€?4. DLI鍜屽厜鎴幏鍐冲畾骞茬墿璐ㄧ敓浜с€?5. 骞茬墿璐ㄦ寜鐓у櫒瀹樻眹寮哄垎閰嶃€?6. 鍣ㄥ畼骞茬墿璐ㄨ浆鎹负鍑犱綍褰㈡€併€?7. 鏂板彾闈㈢Н褰卞搷鍚庣画鏃ユ湡鐨勫厜鎴幏銆?8. 鑼庛€佸彾銆佽姳銆佹灉瀹炵殑鐢熼暱鐘舵€佽兘澶熻緭鍑恒€?
鍩烘湰璁＄畻鍏崇郴锛?
GDD = max(0, meanTempC - baseTemperatureC)

LAI = totalLeafAreaM2 / groundAreaM2

fIPAR = 1 - exp(-lightExtinctionCoefficient * LAI)

APAR = DLI * parEnergyMJPerMol * fIPAR * groundAreaM2

dailyBiomassG = radiationUseEfficiencyGPerMJ * APAR

organBiomassG = dailyBiomassG * organSinkStrength / totalSinkStrength

leafAreaCm2 = leafDryMassG * specificLeafAreaCm2PerG

fruitFreshMassG = fruitDryMassG / fruitDryMatterFraction

鏋滃疄杩戜技鐞冧綋鏃讹細

fruitVolumeCm3 = fruitFreshMassG / fruitDensityGPerCm3

fruitDiameterCm = cubeRoot(6 * fruitVolumeCm3 / PI)

浠ヤ笂涓虹粺涓€鐨勭畝鍖栬绠楁鏋躲€?
鍏佽绠楁硶妯″潡鍐呴儴鍔犲叆鐢熻偛闃舵鐩稿叧鐨勬眹寮轰慨姝ｏ紝浣嗕笉寰楃牬鍧忓叡鍚岃緭鍑烘帴鍙ｃ€?
榛樿姘村垎鍜屽吇鍒嗕緵搴斿厖瓒筹紝涓嶅鍔犳按鑲ヨ儊杩ā鎷熴€?
## 涓冦€佺湡瀹炵暘鑼勮娴嬫暟鎹?
鏂囦欢锛歰bservation.csv

```csv
date,plant_id,height_cm,stem_diameter_mm,node_count,leaf_count,leaf_area_cm2,flower_count,fruit_count,fruit_fresh_mass_g
```

姣忚瀵瑰簲鏌愭牚鐣寗鍦ㄦ煇涓€澶╃殑瀹炴祴璁板綍銆?
瀛楁瑙勫垯锛?
- date锛氬繀椤诲～鍐欍€?- plant_id锛氬繀椤诲～鍐欍€?- 鍏朵粬娴嬮噺瀛楁鍏佽鐣欑┖銆?- 绌虹櫧鏁板€艰В鏋愪负null銆?- 鏈夋暟鍊兼椂蹇呴』涓烘湁鏁堟暟瀛椼€?- plant_id涓庝豢鐪熸鏍紪鍙峰搴斻€?- 涓嶅尮閰嶇殑妞嶆牚璁板綍鏍囪涓烘湭鍖归厤锛屼笉闈欓粯鍒犻櫎銆?
鐪熷疄鏁版嵁鐢ㄤ簬姣旇緝浠跨湡鍜屽疄娴嬬粨鏋溿€?
姣旇緝鍐呭锛?
- 鏍珮
- 鑼庣矖
- 鑺傛暟
- 鍙剁墖鏁伴噺
- 鍙堕潰绉?- 鑺辨暟閲?- 鏋滃疄鏁伴噺
- 鏋滃疄椴滈噸

鏈郴缁熺殑璇ラ」鍔熻兘鏄暟鎹鍏ュ拰妯″瀷缁撴灉鏍￠獙锛屼笉鍖呭惈鑷姩鏈哄櫒瀛︿範璁粌鎴栬嚜鍔ㄥ弬鏁版嫙鍚堛€?
## 鍏€佺粨鏋滄暟鎹?
姣忔棩缇や綋鎸囨爣瀵煎嚭CSV銆?
瀹屾暣鍣ㄥ畼鍜屾鏍姸鎬佸鍑篔SON銆?
淇濆瓨妯″瀷鍙傛暟銆佸垵濮嬬姸鎬併€佺幆澧冭緭鍏ュ拰姣忔棩缁撴灉锛岀‘淇濆悓涓€杈撳叆鑳藉澶嶇幇浠跨湡杩囩▼銆?
## 涔濄€佹紨绀烘暟鎹姹?
婕旂ず鐜鏁版嵁浠呯敤浜庡姛鑳芥祴璇曘€?
婕旂ず鍒濆鐘舵€佷粎鐢ㄤ簬妯″瀷鍚姩娴嬭瘯銆?
涓嶈兘鎶婃紨绀烘暟鎹綔涓虹湡瀹炶娴嬬粨鏋滄垨姝ｅ紡妯″瀷鍙傛暟銆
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
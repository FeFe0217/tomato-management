# 璁炬柦鐣寗涓夌淮鐢熼暱妯℃嫙锛氭寮忔帴鍙ｈ鑼?
鐗堟湰锛歷1.1
鐘舵€侊細姝ｅ紡寮€鍙戞帴鍙ｅ熀绾?
鏈枃浠惰瀹氱畻娉曟ā鍧椼€佹暟鎹ā鍧楀拰涓夌淮娓叉煋妯″潡涔嬮棿鐨勫叡鍚屾帴鍙ｃ€?鎵€鏈夊紑鍙戜汉鍛樺繀椤婚伒瀹堛€?
## 1. 鍏ㄥ眬绾﹀畾

### 1.1 鍛藉悕

- JavaScript瀵硅薄瀛楁锛歝amelCase
- CSV瀛楁锛歴nake_case
- 鏃ユ湡锛歒YYY-MM-DD
- 鍣ㄥ畼绫诲瀷锛歴tem銆乴eaf銆乫lower銆乫ruit

### 1.2 鍗曚綅

| 鏁版嵁 | 鍗曚綅 |
|---|---|
| 娓╁害 | 鈩?|
| DLI | mol路m-2路day-1 |
| 鏍珮銆佸櫒瀹橀暱搴?| cm |
| 鑼庣矖銆佽寧鍗婂緞 | mm |
| 鍙堕潰绉?| cm2 |
| 骞茬墿璐ㄣ€侀矞閲?| g |
| 妞嶆牚鍩洪儴鍧愭爣 | cm |
| 鍣ㄥ畼鏃嬭浆瑙?| degree |

浠跨湡绠楁硶缁熶竴浣跨敤鍘樼背绛夌敓鐗╁鍗曚綅銆?Three.js涓栫晫鍧愭爣缁熶竴浣跨敤绫炽€?
### 1.3 鏁版嵁鍘熷垯

- 浠跨湡缁撴灉蹇呴』鏄櫘閫欽SON鍙簭鍒楀寲瀵硅薄銆?- 绠楁硶涓嶅緱杩斿洖Three.js瀵硅薄銆?- 鎵€鏈夋鏍娇鐢ㄥ敮涓€plantId銆?- 鎵€鏈夊櫒瀹樹娇鐢ㄧǔ瀹歰rganId銆?- 鐜鏁版嵁鐢辨墍鏈夋鏍叡浜€?- 姣忔牚妞嶆牚鍏锋湁鐙珛鐢熼暱鐘舵€併€?- 鐩稿悓鍒濆鐘舵€佸拰鐜鏁版嵁蹇呴』浜х敓鍙鐜扮殑缁撴灉銆?
## 2. 鐜鏁版嵁杈撳叆

鏂囦欢锛歟nvironment.csv

瀛楁锛?
| 瀛楁 | 绫诲瀷 | 鍗曚綅 |
|---|---|---|
| date | string | YYYY-MM-DD |
| mean_temp_c | number | 鈩?|
| dli_mol_m2_day | number | mol路m-2路day-1 |

绀轰緥锛?
```csv
date,mean_temp_c,dli_mol_m2_day
2026-04-01,23.4,16.2
2026-04-02,24.1,17.5
2026-04-03,25.0,18.1
```

瑙ｆ瀽鍚庤浆鎹负锛?
```javascript
{
  date: "2026-04-01",
  meanTempC: 23.4,
  dliMolM2Day: 16.2
}
```

瑙勫畾锛?
- 姣忔棩涓€琛屻€?- 鏃ユ湡蹇呴』鍗囧簭鎺掑垪銆?- 涓嶅厑璁搁噸澶嶆棩鏈熴€?- 鏃ユ湡蹇呴』杩炵画锛屼笉鍏佽缂烘棩銆?- 娓╁害蹇呴』涓烘湁鏁堟暟鍊笺€?- DLI蹇呴』涓哄ぇ浜庢垨绛変簬0鐨勬湁鏁堟暟鍊笺€?- 涓嶅厑璁哥┖鐧界幆澧冨€笺€?- 鏂囦欢閲囩敤UTF-8缂栫爜锛屽厑璁窧OM銆?- 涓嶈繘琛岃嚜鍔ㄦ彃鍊笺€?- 绗竴鏉＄幆澧冭褰曞繀椤绘槸鍒濆妞嶆牚瑙傛祴鏃ユ湡鐨勪笅涓€澶┿€?
鎺ュ彛绫诲瀷锛?
```typescript
type EnvironmentRecord = {
  date: string
  meanTempC: number
  dliMolM2Day: number
}
```

## 3. 鍒濆妞嶆牚鐘舵€佹帴鍙?
鏂囦欢锛歩nitial-plant-state.json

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

浠ヤ笂鏁板€间粎鐢ㄤ簬婕旂ず锛屼笉鑳戒綔涓虹湡瀹炵暘鑼勫疄楠屽弬鏁般€?
瀛楁锛?
| 瀛楁 | 绫诲瀷 | 鍗曚綅 |
|---|---|---|
| observationDate | string | 鏃ユ湡 |
| ageDays | number | day |
| heightCm | number | cm |
| stemDiameterMm | number | mm |
| nodeCount | integer | 涓?|
| leafCount | integer | 鐗?|
| totalLeafAreaCm2 | number | cm2 |
| organDryMassG.stem | number | g |
| organDryMassG.leaf | number | g |
| organDryMassG.flower | number | g |
| organDryMassG.fruit | number | g |

鍒濆鍣ㄥ畼鎷撴墤鍜屽嚑浣曞舰鎬佺敱绠楁硶妯″潡鏍规嵁鍒濆鐘舵€佸強褰㈡€佸弬鏁板缓绔嬨€?
绯荤粺榛樿灏嗗垵濮嬫ā鏉垮鍒剁粰姣忔牚鐣寗銆?姣忔牚妞嶆牚闅忓悗鐙珛鏇存柊鐘舵€侊紝涓嶄汉涓哄鍔犻殢鏈哄樊寮傘€?
## 4. 绉嶆甯冨眬鎺ュ彛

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

瀛楁锛?
| 瀛楁 | 绫诲瀷 | 鍗曚綅 |
|---|---|---|
| plantCount | integer | 鏍?|
| rowCount | integer | 琛?|
| rowSpacingCm | number | cm |
| plantSpacingCm | number | cm |
| originCm | object | cm |

瑕佹眰锛?
- plantCount蹇呴』澶т簬0銆?- rowCount蹇呴』澶т簬0涓斾笉澶т簬plantCount銆?- 闂磋窛蹇呴』澶т簬0銆?- originCm蹇呴』鎻愪緵x銆亂銆亃銆?
妞嶆牚鎸夌収琛屼紭鍏堥『搴忔帓鍒椼€?
姣忔牚缂栧彿锛?
P001銆丳002銆丳003鈥︹€?
植株采用均匀分配到各行的方式。

rowIndex = floor(plantIndex * rowCount / plantCount)

columnIndex = 当前rowIndex中此前已分配的植株数量

实现时使用rowCounts数组记录各行已分配数量：

1. 初始化长度为rowCount的全0数组。
2. 按plantIndex从0开始遍历。
3. 计算rowIndex。
4. columnIndex取rowCounts[rowIndex]。
5. 对应行计数加1。

保证每株只分配一次，且所有行均匀分布。

姣忔牚鍩洪儴鍧愭爣锛?
x = originCm.x + rowIndex * rowSpacingCm

y = originCm.y

z = originCm.z + columnIndex * plantSpacingCm

rowIndex鍜宑olumnIndex浠?寮€濮嬨€?
## 5. 妯″瀷鍙傛暟鎺ュ彛

璋冪敤鏃讹細

```javascript
modelConfig = {
  biologicalParameters
}
```

鍙傛暟鏂囦欢缁撴瀯鍜屾潵婧愯鑼冭03-data-and-parameters.md銆?
绠楁硶涓嶅緱浠庨〉闈㈢粍浠剁洿鎺ヨ鍙栧弬鏁般€?
## 6. 鐢熼暱浠跨湡鍐呮牳鎺ュ彛

鏂囦欢锛?
src/modules/simulation/engine/createSimulationEngine.js

鍞竴鍒濆鍖栧叆鍙ｏ細

```javascript
createSimulationEngine({
  modelConfig,
  environmentSeries,
  plantingLayout,
  initialPlantState
})
```

杩斿洖engine瀵硅薄銆?
蹇呴』瀹炵幇锛?
| 鏂规硶 | 杈撳叆 | 杩斿洖 |
|---|---|---|
| initialize() | 鏃?| 鍒濆SimulationSnapshot |
| step() | 鏃?| 涓嬩竴鏃imulationSnapshot |
| getSnapshot() | 鏃?| 褰撳墠SimulationSnapshot |
| getHistory() | 鏃?| SimulationSnapshot鏁扮粍 |
| reset() | 鏃?| 鍒濆SimulationSnapshot |

### 鏃堕棿瑙勫垯

- dayIndex=0琛ㄧず鍒濆鐘舵€併€?- 鍒濆鏃ユ湡涓篿nitialPlantState.observationDate銆?- 绗竴鏉＄幆澧冭褰曚负鍒濆鏃ユ湡鐨勪笅涓€澶┿€?- step()姣忔鎺ㄨ繘涓€澶┿€?- 姣忔鎺ㄨ繘鏃ユ湡涓庣幆澧僀SV瀵瑰簲銆?- getHistory()鍖呭惈dayIndex=0鐨勫垵濮嬬姸鎬併€?- reset()鎭㈠鍏ㄩ儴妞嶆牚鐨勫垵濮嬬姸鎬併€?- 鐜鏁版嵁鑰楀敖鍚庝豢鐪熷畬鎴愩€?- 瀹屾垚鍚庣户缁皟鐢╯tep()蹇呴』浜х敓SIMULATION_COMPLETED閿欒銆?
### 鍒濆鍖栨鏌?
initialize()蹇呴』妫€鏌ワ細

- 鍥涚被杈撳叆鏄惁瀹屾暣銆?- 鐜鏁版嵁鏃ユ湡鏄惁杩炵画銆?- 鍒濆鏃ユ湡鍜岀涓€鏉＄幆澧冩暟鎹槸鍚﹀尮閰嶃€?- 绉嶆甯冨眬鏄惁鏈夋晥銆?- 鐢熺墿瀛﹀弬鏁版槸鍚﹀畬鏁淬€?- 鍒濆鐘舵€佹暟鍊兼槸鍚︽湁鏁堛€?
涓嶅悎娉曟椂鎶涘嚭SimulationInputError锛屼笉鍏佽闈欓粯浣跨敤閿欒鏁版嵁銆?
## 7. 浠跨湡缁撴灉鎺ュ彛

缁熶竴绫诲瀷锛歋imulationSnapshot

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

鍒濆蹇収environment涓簄ull銆?浠庣涓€澶╄绠楀畬鎴愬悗锛宔nvironment鎵嶅寘鍚湡瀹炶緭鍏ヨ褰曘€?
### 7.1 environment

```javascript
{
  meanTempC: 23.4,
  dliMolM2Day: 16.2
}
```

### 7.2 populationMetrics

| 瀛楁 | 鍚箟 |
|---|---|
| plantCount | 妞嶆牚鎬绘暟 |
| averageHeightCm | 缇や綋骞冲潎鏍珮 |
| averageLeafAreaCm2 | 鍗曟牚骞冲潎鍙堕潰绉?|
| totalFruitCount | 缇や綋鏋滃疄鎬绘暟 |
| estimatedYieldKg | 缇や綋棰勮鏋滃疄椴滈噸鎬婚噺锛屽崟浣峩g |

estimatedYieldKg锛?
鎵€鏈夋鏍猣ruitFreshMassG涔嬪拰闄や互1000銆?
骞冲潎鏍珮鍜屽钩鍧囧彾闈㈢Н鍧囨寜褰撳墠鍏ㄩ儴妞嶆牚璁＄畻銆?
### 7.3 鍗曟牚plant瀵硅薄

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

metrics瀛楁锛?
- heightCm
- stemDiameterMm
- leafCount
- leafAreaCm2
- flowerCount
- fruitCount
- fruitFreshMassG

鎵€鏈夋暟鍊煎繀椤讳笌璇ユ牚鐨勫櫒瀹樻暟鎹繚鎸佷竴鑷淬€?
### 7.4 鍗曚釜organ瀵硅薄

缁熶竴缁撴瀯锛?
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

閫氱敤瀛楁锛?
- organId锛氬叏鐢熷懡鍛ㄦ湡淇濇寔绋冲畾銆?- organType锛歴tem銆乴eaf銆乫lower銆乫ruit銆?- parentOrganId锛氱埗鍣ㄥ畼缂栧彿锛涙牴鍣ㄥ畼涓簄ull銆?- nodeIndex锛氭墍灞炶妭鐐癸紱涓嶉€傜敤鏃朵负null銆?- dryMassG锛氬櫒瀹樺共鐗╄川閲忋€?- positionCm锛氬櫒瀹橀檮鐫€鐐规垨鑼庢璧风偣锛岀浉瀵规鏍熀閮ㄣ€?- rotationDeg锛氬眬閮╔YZ娆ф媺鏃嬭浆瑙掑害銆?- geometry锛氬櫒瀹樼被鍨嬪搴旂殑鍑犱綍鍙傛暟銆?
### 7.5 鍚勫櫒瀹榞eometry鍏蜂綋瑙勫畾

鑼巗tem锛?
```javascript
{
  lengthCm: 5,
  radiusMm: 2
}
```

鍙秎eaf锛?
```javascript
{
  lengthCm: 12,
  widthCm: 6,
  areaCm2: 60,
  leafletCount: 5
}
```

鑺眆lower锛?
```javascript
{
  diameterCm: 1.5
}
```

鏋渇ruit锛?
```javascript
{
  diameterCm: 3,
  freshMassG: 12,
  maturityStage: 0.2
}
```

浠ヤ笂浠呬负鍑犱綍瀛楁绀轰緥锛屼笉鏄ā鍨嬪弬鏁般€?
maturityStage鑼冨洿涓?鑷?銆?
鍣ㄥ畼ID绀轰緥锛?
- 鑼庯細P001-STEM-N01
- 鍙讹細P001-LEAF-N01
- 鑺憋細P001-FLOWER-I01-F01
- 鏋滐細P001-FRUIT-I01-F01

宸叉湁鍣ㄥ畼ID涓嶅緱鍥犳瘡鏃ョ敓闀胯€屾敼鍙樸€?
鏂板鍣ㄥ畼鐢熸垚鏂癐D銆?
## 8. 浠跨湡鎺у埗鎺ュ彛

鏂囦欢锛?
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

杩斿洖锛?
- start()
- pause()
- step()
- reset()
- dispose()
- getStatus()

鐘舵€佸彇鍊硷細

- ready
- running
- paused
- completed
- disposed

瑙勫垯锛?
start()锛氭寜intervalMs杩炵画鎺ㄨ繘锛屾瘡娆℃帹杩涗竴澶┿€?
pause()锛氬仠姝㈣繛缁繍琛屻€?
step()锛氬仠姝㈣嚜鍔ㄦ挱鏀惧苟鍗曠嫭鎺ㄨ繘涓€澶┿€?
reset()锛氬仠姝㈣繍琛屽苟鎭㈠鍒濆鐘舵€併€?
dispose()锛氭竻闄よ鏃跺櫒鍜岃繍琛岃祫婧愩€?
getStatus()锛氳繑鍥炲綋鍓嶇姸鎬併€?
onSnapshot(snapshot)锛氭瘡娆″垵濮嬪寲銆佹帹杩涙垨閲嶇疆鍚庤皟鐢ㄣ€?
onStatusChange(status)锛氳繍琛岀姸鎬佸彉鍖栨椂璋冪敤銆?
onError(error)锛氬彂鐢熻绠楅敊璇椂璋冪敤銆?
鐜鏁版嵁鑰楀敖鏃惰嚜鍔ㄥ仠姝㈠苟璁剧疆completed銆?
dispose鍚庝笉鍏佽缁х画杩愯銆?
## 9. 鏁版嵁妯″潡鎺ュ彛

鏂囦欢锛?
src/modules/simulation/data/

### 鐜鏁版嵁

```javascript
parseEnvironmentCsv(file)
```

杩斿洖Promise<EnvironmentRecord[]>銆?
### 鐪熷疄瑙傛祴鏁版嵁

```javascript
parseObservationCsv(file)
```

杩斿洖Promise<ObservationRecord[]>銆?
### 鏁版嵁瀵规瘮

```javascript
compareObservationData(observations, history)
```

杩斿洖閫愭棩鏈熴€侀€愭鏍殑瀹炴祴涓庢ā鎷熺粨鏋滃姣斻€?
### CSV瀵煎嚭

```javascript
exportMetricsCsv(history)
```

瀵煎嚭姣忔棩缇や綋鎸囨爣銆?
### JSON瀵煎嚭

```javascript
exportSimulationJson(result)
```

瀵煎嚭瀹屾暣浠跨湡杩囩▼銆?
瀵煎嚭閫氳繃娴忚鍣ㄤ笅杞藉畬鎴愩€?
## 10. 閿欒澶勭悊鎺ュ彛

鏁版嵁杈撳叆鍜屽弬鏁伴獙璇侀敊璇粺涓€浣跨敤锛?
```javascript
{
  name: "SimulationInputError",
  code: "INVALID_ENVIRONMENT_DATE",
  message: "鐜鏁版嵁鏃ユ湡涓嶈繛缁?,
  field: "date",
  rowNumber: 3
}
```

code蹇呴』鑳藉鍖哄垎閿欒绫诲瀷銆?
鑷冲皯鏀寔锛?
- INVALID_CSV_HEADER
- INVALID_NUMBER
- INVALID_DATE
- DUPLICATE_DATE
- MISSING_DATE
- INVALID_INITIAL_STATE
- INVALID_PLANTING_LAYOUT
- INVALID_MODEL_PARAMETERS
- SIMULATION_COMPLETED

rowNumber鎴杅ield涓嶉€傜敤鏃跺厑璁镐负null銆?
## 11. 鍏卞悓寮€鍙戣鍒?
绠楁硶妯″潡璐熻矗浜х敓瀹屾暣SimulationSnapshot銆?
娓叉煋妯″潡鍙秷璐筍imulationSnapshot銆?
娓叉煋妯″潡涓嶉噸鏂拌绠楃敓鐗╁鎸囨爣銆?
绠楁硶妯″潡涓嶅紩鐢═hree.js銆?
Vue椤甸潰涓嶇洿鎺ュ疄鐜扮敓闀垮叕寮忋€?
浠讳綍鍏卞悓鎺ュ彛鍙樺寲蹇呴』鏇存柊鏈枃浠躲€
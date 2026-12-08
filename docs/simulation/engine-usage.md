# 生长仿真模块

引擎使用每日气温与 DLI 推进积温、叶面积、冠层截光和器官干物质分配。公开演示使用 `public/demo-data/environment-sample.csv`。初始观测日期应为第一条环境记录的前一天。

```js
const engine = createSimulationEngine({
  modelConfig: { biologicalParameters },
  environmentSeries: await parseEnvironmentCsv(environmentFile),
  plantingLayout,
  initialPlantState,
})

const initialSnapshot = engine.initialize()
const nextSnapshot = engine.step()
const history = engine.getHistory()
```

队列播放使用 `createSimulationController({ engine, onSnapshot, onStatusChange, onError })`。调用 `reset()` 恢复初始快照并清空后续历史，离开页面时调用 `dispose()`。初始状态只提供花和果的总干重，因此每类非零干重会初始化为一个代表性器官。

`parseObservationCsv(file)` 支持留空的测量字段。`compareObservationData(observations, history)` 按日期和植株编号匹配并返回八项指标的绝对误差，未匹配记录仍保留。节数从快照的茎段数量得出。

`exportMetricsCsv(history)` 返回 `simulation-metrics.csv` 的文本。`exportSimulationJson({ initialPlantState, plantingLayout, biologicalParameters, environmentSeries, history })` 返回 `simulation-result.json` 的文本。页面集成时将文本包装为 Blob 并触发浏览器下载。完整运行结束后导出可保存全部日期的快照。

参数 JSON 使用逐项标注的演示估值，尚未经过文献核定或实测校准。冬季 112 天和夏季 88 天的天气表包含日均温和照度（lx）。实测仿真需补充经核实的 DLI（mol/m²/day），包括光谱换算依据和光照时间信息。

本地提取可使用 `python scripts/extract-observed-weather.py <工作簿> <输出CSV>`，需要安装 openpyxl。脚本保留照度原单位和来源行号，输出位置应选在仓库外。

运行测试使用 `node --test tests/*.test.js`，构建使用 `npm run build`。

## 独立命令行实验

从仓库根目录运行下面的 PowerShell 命令。样例使用 6 株番茄、30 天合成环境和现有 `estimated` 生物学参数。输出标记为 `synthetic`，用途是验证程序和模型计算。

```powershell
node scripts/run-simulation-experiment.js `
  --environment public/demo-data/synthetic-environment-30d.csv `
  --initial public/demo-data/synthetic-initial-plant.json `
  --parameters src/modules/simulation/config/biological-parameters.json `
  --layout public/demo-data/synthetic-planting-layout.json `
  --start 2026-04-01 --end 2026-04-30 --data-kind synthetic `
  --out (Join-Path $env:TEMP 'tomato-synthetic-30d')
```

起止日期均包含在实验内。初始 JSON 的 `observationDate` 必须是 `--start` 前一个日历日。本例以 2026-03-31 为第 0 天，使用 2026-04-01 的温度和 DLI 完成第一次推进。环境表使用 `date,mean_temp_c,dli_mol_m2_day` 表头，整份 CSV 必须日期连续并覆盖所选区间。DLI 列缺失或留空会报错，lx 数据需保留原始单位并另行取得可靠的 DLI。

使用自备数据时传入 `--data-kind user-supplied`。这一标签记录输入类别，数据质量和参数来源仍需独立核实。参数 JSON 沿用项目结构，每个参数需带来源类型、引用和说明。输出目录的父目录必须存在，输出目录本身需要是新目录。重复运行时更换 `--out`。

- `plant-metrics.csv` 每株每天一行，含第 0 天，共 186 条数据记录。
- `simulation-result.json` 含输入配置、参数、选定的环境记录和 31 个完整快照。
- `experiment-report.json` 含实验配置、逐参数来源和运行诊断。每一步逐株核对总干重增量与当日模型预测干物质产量，并逐器官核对按汇强分配的增量及花转果时继承的干重，另查非有限数、负干重及初始状态修改。诊断衡量计算一致性，参数仍为演示估值。

30 天合成演示结束时，48 个果实分两批形成。4 月 19 日形成的 24 个，成熟指数约为 0.316，平均鲜重 3.57 g。4 月 28 日形成的 24 个，成熟指数约为 0.058，平均鲜重 0.93 g。两批均处于发育期，合计平均鲜重约 2.25 g。成熟指数按坐果后的累计有效温度除以 550 ℃·d 估算，上限为 1。果实鲜重由当时的果实干重除以 0.06 的演示干物质比例得到。

`fruitFreshMassG` 表示单株当前全部果实鲜重。`estimatedYieldKg` 表示当前快照全部植株的果实鲜重总和，单位 kg，包含未成熟果实。当前模型没有采收过程，也未单独汇总成熟果实鲜重。

## 实测数据接入检查

1. 用 `extract-observed-weather.py` 从原始日均表提取到仓库外的新 CSV。用 `parseObservedWeatherCsv(file, { season, sourceFile })` 复核连续性并保留源行。该 CSV 含 `mean_illuminance_lx`，用于核查，不能直接作为实验环境输入。
2. 为每季取得同批次、同日期的可靠 DLI。可使用直接测量的 DLI 或从有时间戳、覆盖情况和传感器说明的 PPFD 数据积分。夏季原始序列标为 2025 年，日均表标为 2026 年，需先确认批次年份。日均 lx 不作替代，也不补缺日。
3. 准备起始日前一日的初始状态与现场布局。核实生长表的年份、株高和茎粗单位、植株标签，再建立源标签到仿真 `plantId` 的映射。干物质与果实表的样本编号在确认采样日期、统计层级和对应植株之前保持独立。
4. 仅在逐日温度与 DLI、初始观测和布局齐备后运行 `--data-kind user-supplied`。逐株验证需同季、同日、同株及同单位的观测。参数来源保持当前 `estimated` 标记，直到有独立证据支持更新。

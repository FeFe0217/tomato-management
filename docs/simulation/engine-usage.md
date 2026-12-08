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

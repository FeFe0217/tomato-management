# 三维渲染与页面集成规范

版本：v1.0

本文件规定Three.js渲染模块与生长算法模块之间的连接方式。

## 一、坐标系

Three.js世界坐标：

- X：温室横向、行间方向。
- Y：竖直向上。
- Z：种植行延伸方向。
- 单位：米。

算法器官坐标：

- 相对植株基部。
- X、Y、Z方向与Three.js一致。
- 单位：厘米。

转换：

worldCoordinateM = localCoordinateCm / 100

器官旋转角以度提供，渲染模块转换为弧度。

## 二、植株布局

算法输出每株的：

- plantId
- rowIndex
- plantIndexInRow
- basePositionCm

渲染模块使用basePositionCm定位植株。

不得在渲染模块中重新计算行列编号。

## 三、温室场景配置

文件：

src/modules/simulation/config/greenhouse-scene.json

结构：

```json
{
  "schemaVersion": "1.0.0",
  "lengthM": 12,
  "widthM": 8,
  "eaveHeightM": 3,
  "ridgeHeightM": 4,
  "roofType": "gable"
}
```

上述尺寸为演示场景配置，不代表实际温室测量结果。

字段：

- lengthM：温室长度。
- widthM：温室宽度。
- eaveHeightM：温室檐口高度。
- ridgeHeightM：温室屋脊高度。
- roofType：屋顶形式，当前使用gable。

## 四、三维渲染模块接口

目录：

src/modules/simulation/renderer/

### 1. 创建温室场景

```javascript
createGreenhouseScene(container, greenhouseConfig)
```

参数：

- container：DOM容器。
- greenhouseConfig：温室配置。

返回：

```javascript
{
  updateSnapshot(snapshot),
  resize(),
  dispose()
}
```

功能：

- 创建温室壳体。
- 创建地面和种植区域。
- 创建相机和光照。
- 创建轨道控制器。
- 创建多株番茄。
- 更新植株。
- 响应容器尺寸变化。
- 清理Three.js资源。

### 2. 创建单株番茄

```javascript
createTomatoPlant(plantState)
```

输入完整单株plant对象。

返回THREE.Group。

### 3. 更新单株番茄

```javascript
updateTomatoPlant(plantGroup, nextPlantState)
```

按plantId和organId匹配已有物体。

已有器官更新位置、旋转和几何参数。

新器官创建新物体。

不存在的器官按仿真结果移除。

### 4. 更新整个温室

```javascript
scene.updateSnapshot(snapshot)
```

按plantId更新整个群体。

不得在每次更新时无条件重建整个温室。

## 五、Vue组件接口

### GreenhouseScene.vue

Props：

- snapshot
- greenhouseConfig

Emits：

- ready
- error

负责显示Three.js场景。

### EnvironmentPanel.vue

Props：

- date
- environment

负责显示当前日期、温度、DLI。

### PopulationMetricsPanel.vue

Props：

- metrics

负责显示平均株高、平均叶面积、果实总数、预计产量。

### SimulationToolbar.vue

Props：

- status

Emits：

- start
- pause
- step
- reset

负责仿真控制。

### GrowthSimulationView.vue

负责：

- 创建仿真内核。
- 初始化仿真。
- 创建仿真控制器。
- 保存currentSnapshot。
- 将同一份currentSnapshot传给三维场景和指标面板。
- 管理环境CSV上传。
- 管理初始状态及参数配置。
- 管理结果导出。

Vue不直接编写生长公式。

## 六、页面路由

新页面：

GrowthSimulationView.vue

路由：

/simulation

原有：

/overview
/environment
/irrigation
/growth

继续保留。

原数据分析页面由三维生长模拟页面替代。

导航栏显示名称：

三维生长模拟

## 七、数据同步规则

每次engine.step()完成：

1. 返回新的SimulationSnapshot。
2. 更新Vue的currentSnapshot。
3. Three.js接收新的snapshot。
4. 环境面板接收snapshot.environment。
5. 群体指标面板接收snapshot.populationMetrics。
6. 日期显示snapshot.date。

所有组件必须使用同一个快照，不能各自计算日期和指标。

## 八、模块文件边界

算法和数据负责人：

src/modules/simulation/engine/
src/modules/simulation/data/
src/modules/simulation/config/biological-parameters.json

三维场景和页面负责人：

src/modules/simulation/renderer/
src/components/simulation/
src/views/GrowthSimulationView.vue
src/router/index.js

双方共同维护：

docs/simulation/

## 九、验收要求

- 算法输出能够直接传给Three.js。
- 三维场景能够按plantId更新植株。
- 每个器官能够按organId更新。
- 单位转换正确。
- 仿真日期和环境数据一致。
- 指标面板与三维场景使用同一个快照。
- reset能够恢复初始状态。
- dispose能够清理资源。
- 不存在算法模块依赖Three.js的情况。
- 不存在渲染模块重复计算生物学指标的情况。
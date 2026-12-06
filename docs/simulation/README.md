# 设施番茄三维生长模拟开发文档

正式版本：v1.1

## 文档阅读顺序

1. 01-requirements-and-architecture.md
   - 最终功能
   - 技术选型
   - 总体架构

2. 02-interface-contract.md
   - 输入数据结构
   - 算法函数
   - 仿真结果
   - 器官几何结构
   - 控制器和错误处理

3. 03-data-and-parameters.md
   - CSV规范
   - 初始状态
   - 生物学参数
   - 真实观测数据

4. 04-renderer-and-integration-contract.md
   - 三维坐标系
   - Three.js接口
   - Vue组件接口
   - 页面集成

## 开发规则

02-interface-contract.md和04-renderer-and-integration-contract.md是双方共同遵守的接口基线。

算法模块内部实现由算法负责人独立完成。

三维渲染内部实现由渲染负责人独立完成。

共同接口变更必须通过GitHub Issue和Pull Request记录。
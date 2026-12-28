# 界面与计算 / Application

从 `main.mjs` 进入军表编辑器，`match.mjs` 将编组转换为矩阵输入。`battlefields.mjs` 保存任务地图索引，手册由用户在本机导入。

实战数据与应用独立更新。`source-index.mjs` 核对 PyPI 稳定版本和 11 版日期，`online-source.mjs` 校验和读取数据，`data-update.mjs` 准备更新并比较价目。`source-convert.mjs`、`source-kit.mjs` 和 `source-review.mjs` 负责转换与条件修正。`pack-store.mjs` 在同一事务中保留两个版本并切换选择。`source-panel.mjs` 定义入口与状态。`app-release.mjs` 按需检查 GitHub 最新正式版。见[核对记录](../PACKS.md)。

The editor starts in `main.mjs`. The combat adapter is in `match.mjs`. The map index lives in `battlefields.mjs`. See [notices](../NOTICE.md) for PDF.js licensing.

# 界面与计算 / Application

从 `main.mjs` 进入军表编辑器，`match.mjs` 将编组转换为矩阵输入。`battlefields.mjs` 保存任务地图索引，手册由用户在本机导入。

实战库由用户触发下载。`online-source.mjs` 固定来源并验证压缩包，`source-convert.mjs`、`source-kit.mjs` 和 `source-review.mjs` 负责转换与版本修正。`pack-store.mjs` 在同一事务中写入新数据并切换选择。`source-panel.mjs` 定义入口、进度与失败提示。见[版本核对记录](../PACKS.md)。

The editor starts in `main.mjs`. The combat adapter is in `match.mjs`. The map index lives in `battlefields.mjs`. See [notices](../NOTICE.md) for PDF.js licensing.

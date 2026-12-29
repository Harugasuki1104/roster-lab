# 界面与计算 / Application

从 `main.mjs` 进入军表编辑器，`match.mjs` 将编组转换为矩阵输入。`duel.mjs` 为独立单位 PK 入口。两种模式共用战斗计算，普通选择和合法联合使用相同的选择器。`battlefields.mjs` 保存配对索引，`terrain.mjs` 绘制内置地形，`board-guide.mjs` 展示摆放尺寸，`map-dimensions.mjs` 处理英寸网格、底板配对与量距标注。`guide-file.mjs` 按需读取、核验并缓存同版官方手册。

`labels-zh.mjs` 和 `zh-lexicon.mjs` 提供中英文显示和搜索。装备别名在当前卡内匹配，计算仍使用原始档位和关键词。

实战数据与应用独立更新。`bundled.mjs` 验证并读取发布包内的压缩快照。`source-scope.mjs` 先确定当前对战范围，再检查字段。`source-index.mjs` 核对 PyPI 稳定版本和 11 版日期，`online-source.mjs` 校验和读取数据，`data-update.mjs` 准备更新并比较价目。`source-convert.mjs`、`source-kit.mjs` 和 `source-review.mjs` 负责转换与条件修正。`pack-store.mjs` 在同一事务中保留两个版本并切换选择。`source-panel.mjs` 定义入口与状态。`app-release.mjs` 按需检查 GitHub 最新正式版。见[核对记录](../PACKS.md)。

The editor starts in `main.mjs`. The combat adapter is in `match.mjs`. `duel.mjs` opens the standalone matchup tool. `terrain.mjs` draws the offline map layouts indexed by `battlefields.mjs`. `bundled.mjs` verifies the compressed snapshot. `source-scope.mjs` filters eligible units before reading their equipment. `map-dimensions.mjs` calculates edge labels. `guide-file.mjs` manages optional local HD maps. `labels-zh.mjs` keeps display labels separate from combat rules. See [notices](../NOTICE.md) for PDF.js licensing.

# 军表工坊 · Roster Lab

[下载 v0.2.0 / Download v0.2.0](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0.2.0) · [数据格式 / Data packs](PACKS.md) · [MIT](LICENSE) · [English](#english)

军表工坊是一款以本地存储为主的桌面战棋工具。你可以建两份军表，在一张表里比较每对单位的预期伤害、击杀模型数和满血灭队概率。界面为简体中文。HTML 和安卓应用共用同一套编辑器和概率算法，建表和计算可以离线完成，无需账号或大模型。

## 下载与试算

| 文件 | 如何使用 |
| --- | --- |
| [RosterLab-v0.2.0.html](https://github.com/Harugasuki1104/roster-lab/releases/download/v0.2.0/RosterLab-v0.2.0.html) | 下载到固定目录，用支持本地脚本的现代浏览器打开。可在电脑和安卓浏览器使用。 |
| [RosterLab-v0.2.0.apk](https://github.com/Harugasuki1104/roster-lab/releases/download/v0.2.0/RosterLab-v0.2.0.apk) | 签名安装包，Android 8.0 及以上，需 Android 系统 WebView 100 或更高版本。 |
| [SHA256SUMS.txt](https://github.com/Harugasuki1104/roster-lab/releases/download/v0.2.0/SHA256SUMS.txt) | 下载文件的 SHA-256 校验值。 |

**第一次使用**　打开首页，点「一键获取真实数据」。应用从 [PyPI](https://pypi.org/project/wh40kdc/1.6.2/) 获取 2.36 MB 的社区数据源，在设备上校验、转换并切换到实战库。成功后可断网重开。只想体验界面时可以直接使用演练库。

- 这版固定使用 11 版 2026 年 12 月 9 日的快照，包含 30 份阵营价目、36 个阵营与战团选项、1,015 张单位卡。未收录传奇、仅限巡逻队的卡和没有价格的条目。单位名与武器名以英文为主，支持部分中文别名。编组、换装与技能细节见[核对记录](PACKS.md)。
- 无法直连时，在浏览器中[下载原文件](https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz)，进入「数据包 → 选择已下载的压缩包」，无需解压。两个入口都校验原文件及内部 JSON 的 SHA-256，不执行包内代码。
- 获取数据会访问 PyPI 的文件服务，服务方可见正常下载请求的网络信息。应用不发送军表、备份或设备标识。没有后台更新。APK 仅增加联网权限。需要完全无联网权限的安装包时，可使用[原版 v0](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0)。
- **[Powered by 40kdc-data](https://40kdc.alpacasoft.dev/)** · © 2026 Alpaca Software 与 40kdc 社区贡献者。社区整理内容采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，应用在本机筛选、转换、修正并补充部分中文别名。原作和商标权利保留，详见[声明](NOTICE.md)。

### 生成矩阵

1. 在「军表库」给两张表分别点 A 和 B。点「攻防矩阵 → 生成攻防矩阵」。
2. 选择射击、近战、射击加近战或警戒，切换进攻方向和指标。点击格子查看伤害分布和武器贡献。
3. 固定一次结果，再改射距、掩体、指挥重投或条件能力。第二行展示与对照的差值。
4. 想改编成时，点军表名称，调整人数、装备或领导和辅助关系。也可从空表开始或粘贴黑图书馆格式的中文文本。

**公开版数据**　内置五份原创演练军表，共 20 张虚构单位卡。首页「赛事参考」有五份 2026 年 12 月的战绩摘要与原表链接。实战库第一次打开时另建五份小型试算军表，分别来自星际战士、帝皇禁军、欧克蛮人、混沌星际战士和钛帝国。这些是试算组合，与赛事军表分开。也可以导入有权使用的自制数据包。项目未打包 Games Workshop 规则原文、官方插画、完整第三方数据库、选手名单或用户军表。

## 任务地图

选好两份军表后打开「任务地图」，或直接选择双方的任务颜色。可以在 15 种配对、每组 A / B / C 三张布局间切换。按主办方指定选图，未指定时可协商随机。攻守方与所选任务的颜色独立。

- 内置原创部署区示意和页码索引。精确的地形位置、目标点和标尺见 [2026 年 12 月 9 日英文版 Event Companion](https://assets.warhammer-community.com/eng_09-12_warhammer40k_event_companion-nhuujbdwr1-bkjc4crzf4.pdf#page=7) 第 9 至 53 页。
- 首次选择「下载官方 PDF」获取原件，再点「导入手册，离线看图」。浏览器会核验手册版本，仅在本机保存。点击「看大图」切换布局、旋转、放大。图例和整页可分别查看。
- 手册与军表分开保存，导出备份或随身版时不会附带 PDF。网页存储被清除后需重新导入。其他语言或日期的文件无法通过本版校验，仍可直接查看官方页码链接。

## 本地数据与备份

- 点「数据包 → 下载 JSON 模板」可制作自己的卡片。导入前请阅读[字段说明](PACKS.md)。同一数据包更新时保持其 `id` 不变。不同数据包的军表分别存储。
- 「备份与恢复」导出的 JSON 保存军表和配装。换机时，先在新设备载入匹配的数据包，再导入军表备份。请保留原始数据包文件。
- 浏览器使用 IndexedDB 与本地存储。文件路径、浏览器和系统文件提供程序可能影响存档可见性。安卓应用有独立存储。清除应用数据、卸载或更换设备前请导出 JSON。
- 「随身版 HTML」可包含当前数据包和军表原文。独立矩阵也含所选军表的部分数据。分享前请核对个人信息和内容授权。应用没有分析脚本，不请求共享存储权限。外部资料链接需要主动点击。

## 计算范围

矩阵的每一格都从满编和满血独立计算，默认已满足视线和接战条件。期望扣血受目标剩余生命限制，模型间的伤害溢出按攻击类型处理。概率引擎按骰子分布逐步结算，含可用的进攻和防守重投。武器属性、关键词、卡片效果和已实现的条件决定结果。

矩阵未模拟移动、视线、冲锋成功率、反击、复活或一整场的资源消耗。部分特殊技能、混编分伤、临时随从和自定义编军需要人工核对。收录了技能名称也可能尚未实现对应效果。请以「计算范围」和单元格明细为准。

## 构建和测试

使用 Python 3.11 及以上构建独立 HTML。核心测试使用 Node.js 22 及以上。构建器只读取本仓库内的代码和原创示例，不联网下载数据。

```sh
python build.py
node --test
```

输出在 `dist/`。运行 `python source_browser_test.py` 可模拟下载失败、取消等情况。将环境变量 `ROSTERLAB_ARCHIVE` 指向仓库外的原始 `wh40kdc-1.6.2.tar.gz` 后，`node --test` 和上述浏览器测试还会检查全库配装、切换与恢复。所有测试都能在离线环境运行。

可选界面测试需要安装 Python Playwright 和 Chromium，或用 `CHROME_PATH` 指向本机 Chrome，再运行 `python browser_test.py`。

构建 APK 需要 JDK 21、Android SDK Platform 36、Build Tools 36.0.0，以及 `JAVA_HOME` 和 `ANDROID_HOME`。若使用自有签名库，请通过环境变量指定 `ROSTERLAB_KEYSTORE`、`ROSTERLAB_PASSWORD` 和可选的 `ROSTERLAB_ALIAS`，再运行 `python apk.py`。Windows 首次本地签名也可运行 `python apk.py --init-signing`。后续请保留并复用原签名，切勿提交密钥。自签名版本无法直接覆盖由另一密钥签名的版本。

## 项目信息

开发者为 **OpenAI Codex（AI 编程助手）**，功能需求与发布由 [Harugasuki1104](https://github.com/Harugasuki1104) 提供和管理。源码与原创演练数据按 [MIT 许可证](LICENSE) 提供。第三方商标、资料与用户导入内容保留各自权利。详见[声明](NOTICE.md)。

这是独立、非官方的爱好者项目，与 Games Workshop 及赛事主办方没有隶属、赞助或认可关系。请对照活动采用的正式规则和数据卡。

---

## English

**Roster Lab** is a local-first tabletop roster editor and combat probability calculator. The single-file HTML and the Android app use the same editor and calculation engine. The interface is in Simplified Chinese. You can build rosters and compare units offline without a login or AI service.

### Get started

1. Download the [HTML or signed Android APK](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0.2.0). Open the saved HTML in a modern desktop or Android browser. The APK requires Android 8.0+ with Android System WebView 100+.
2. Select **一键获取真实数据** on the home page to download and convert [wh40kdc 1.6.2](https://pypi.org/project/wh40kdc/1.6.2/) locally. Once cached, it works offline. To try the fictional practice library, skip this step.
3. In **军表库**, assign two rosters to **A** and **B**. Open **攻防矩阵** and select **生成攻防矩阵**.
4. Switch attack direction, combat phase and metric. Select a cell for a damage distribution and weapon breakdown. Pin a result, then adjust range, cover, command rerolls and available rule options.
5. Edit model counts, loadouts and attached characters. Build from scratch or paste a supported Chinese roster export.

The public release ships with five original practice rosters and 20 fictional unit cards. **赛事参考** links to five December 2026 tournament lists with short editorial summaries. The optional download opens a separate library with five small practice groups built on real profiles. Tournament references are separate. The 11th edition snapshot is pinned to 9 December 2026 and has 1,015 priced, non-Legends cards across 30 price lists, with 36 faction and chapter choices. Combat Patrol exclusives are excluded. Many names remain in English. Check [coverage and known exceptions](PACKS.md) before play. No full game database, publisher artwork, official rulebook, player directory or personal roster archive is distributed.

**[Powered by 40kdc-data](https://40kdc.alpacasoft.dev/)** · © 2026 Alpaca Software and 40kdc community contributors. Their enrichment data is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Local processing filters the snapshot, converts data structures, applies reviewed fixes and adds Chinese search aliases. Underlying works and trademarks retain their respective rights.

The app makes a single HTTPS GET to PyPI's file host on request, without sending rosters or analytics. The host sees ordinary network metadata. There are no background syncs. Both the archive and its JSON member are checked against pinned SHA-256 digests. No package code is run. If direct access fails, download the source archive from PyPI and select **数据包 → 选择已下载的压缩包** without unpacking it. The only APK permission is INTERNET. The [original v0 build](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0) remains available without that permission.

### Mission maps

**任务地图** reads the missions of the two selected rosters. Choose any two colours manually or use the current pairing. Each of the 15 pairs has three layouts. The app includes original deployment diagrams and links to pages 9–53 of the [9 December 2026 English Event Companion](https://assets.warhammer-community.com/eng_09-12_warhammer40k_event_companion-nhuujbdwr1-bkjc4crzf4.pdf#page=7). Deployment sides are independent of mission colours.

For measured terrain and objective positions, download the original PDF from the publisher and select **导入手册，离线看图**. The local reader checks the exact edition, then stores a copy on this device when storage is available. **看大图** opens the larger viewer with rotation, zoom and layout controls. Use the official link if the file is from a different edition or language. The PDF is excluded from portable pages and roster backups.

### Data, privacy and limits

Use **数据包** to import a [local JSON pack](PACKS.md). Keep the pack ID stable between updates. Use **备份与恢复** to export your rosters. A backup stores roster choices and requires its matching pack. Keep both files. Browser storage may change with browser profile, file location or document provider. Android has its own library. Export before clearing storage, updating, changing devices or uninstalling. A portable HTML export may include an imported pack and the original pasted text. Check rights and privacy before sharing any export.

Every matrix cell starts at full strength. The engine propagates discrete dice distributions to estimate actual wounds removed, models destroyed and the probability of wiping the full unit. It assumes legal line of sight and engagement. Movement, charge success, fight sequencing, resurrection and whole-game resource management are outside the model. Card names alone do not activate rules. Review the calculation notes and conditional effects for your matchup.

### Build and verify

Run `python build.py` with Python 3.11+ for `dist/RosterLab-v0.2.0.html` and `node --test` with Node.js 22+ for the core tests. The build uses the Python standard library and bundled sources. For offline browser tests, install Python Playwright and Chromium or set `CHROME_PATH`, then run `python browser_test.py` and `python source_browser_test.py`. Set `ROSTERLAB_ARCHIVE` to a local copy of the original PyPI source archive outside this repository to include full offline conversion, editing, cache and rollback tests.

The Android build needs JDK 21, Android SDK Platform 36 and Build Tools 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME`. Provide your own keystore with `ROSTERLAB_KEYSTORE`, `ROSTERLAB_PASSWORD` and optionally `ROSTERLAB_ALIAS`. Run `python apk.py`. Windows users may generate a local key once with `python apk.py --init-signing`. Keep the key private and reuse it for upgrades. Builds signed with a different key cannot update the release in place.

### Credits and license

Developed by **OpenAI Codex**, an AI coding assistant. Product direction and publishing by [Harugasuki1104](https://github.com/Harugasuki1104). The original software and practice data are distributed under the [MIT License](LICENSE). See [NOTICE.md](NOTICE.md) for third-party rights and attribution. This independent fan utility is unaffiliated with and not endorsed by Games Workshop or event organizers.

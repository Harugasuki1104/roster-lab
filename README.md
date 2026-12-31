# 军表工坊 · Roster Lab

[下载 v0.2.8 / Download v0.2.8](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0.2.8) · [数据格式 / Data packs](PACKS.md) · [MIT](LICENSE) · [English](#english)

军表工坊是一款以本地存储为主的桌面战棋工具。你可以建两份军表，在一张表里比较每对单位的预期伤害、击杀模型数和满血灭队概率。界面为简体中文。HTML 和安卓应用共用同一套编辑器和概率算法，建表和计算可以离线完成，无需账号或大模型。

## 下载与试算

| 文件 | 如何使用 |
| --- | --- |
| [RosterLab-v0.2.8.html](https://github.com/Harugasuki1104/roster-lab/releases/download/v0.2.8/RosterLab-v0.2.8.html) | 下载到固定目录，用支持本地脚本的现代浏览器打开。可在电脑和安卓浏览器使用。 |
| [RosterLab-v0.2.8.apk](https://github.com/Harugasuki1104/roster-lab/releases/download/v0.2.8/RosterLab-v0.2.8.apk) | 签名安装包，Android 8.0 及以上，需 Android 系统 WebView 100 或更高版本。 |
| [SHA256SUMS.txt](https://github.com/Harugasuki1104/roster-lab/releases/download/v0.2.8/SHA256SUMS.txt) | 下载文件的 SHA-256 校验值。 |

**首次安装即可离线使用。** 两个发布文件均内置由 [wh40kdc 1.6.3](https://pypi.org/project/wh40kdc/1.6.3/) 转换的常规对战数据和 45 张可量距布局。首次启动无需下载压缩包或手册。软件版本为 v0.2.8，数据规则日期为 2026-12-09。

### 从 v0.2.4 升级

安卓可直接覆盖安装，先前已安装 v0.2.8 本地版的用户无需重装。浏览器用户请先在旧版「备份与恢复」中导出 JSON，再打开新版。建议保留旧文件，确认新版本能读到军表后再清理。

### 配装与搭乘

- **添加单位**　手机打开军表先显示单位列表。可按 HQ、非 HQ、步兵、载具、骑乘、巨兽和兵线等筛选，支持一次加入多队。
- **调整配装**　点武器名展开档位和关键词。＋／− 只改当前一项，换装时记得减去原来的武器。超额、缺件或互斥会显示在「编军提示」中，已识别的武器仍按填写数量参与计算。要联动替换，可以用「批量换装」。
- **查看能力**　资料卡和强化选择页提供中文速查。部分强化授予的武器可以参与计算。携带多把普通近战武器时，按携带者选择主武器，带「额外攻击」的武器照常加入。具体生效项请看「计算范围」和「武器拆解」。
- **通过射击孔开火**　在「单位列表 → 搭乘与射击孔」中选车、勾选乘员并保存。支持自动选枪和手选。每名乘员最多提供一把合用的远程武器，所有乘员共用车上的射击孔。特殊搭乘条件请核对数据卡。

例如将根除者小队编入冲击者突击艇，启用「通过射击孔开火」。矩阵保留冲击者、根除者各自的结果，另列一条射击孔组合。组合在己方射击时使用载具的规则，车载武器和借用的枪共享钢铁风暴重投，乘员的单位能力不会转移。组合在近战、警戒和防守时只计算载具。**这些结果代表不同情景，不能相加**，也不重复计分。要保留搭乘关系请使用 JSON 备份。

### 中文名与英文原名

在「资料库」「添加单位」和「单位 PK」中，可以输入中文或英文，例如“锤头鲨”或 `Hammerhead`。配装和数据卡保留英文名，方便对照档位。内置 1.6.3 的 1,015 张卡和 4,857 个武器档位已检查中文显示和配装匹配，译名属于玩家用语，个别专有名词采用意译或音译。部分能力、团策及新数据未收录的词仍显示原文。更新显示词表不改写原始军表。

### 单位 PK

1. 电脑点顶部「单位 PK」，手机点底栏中间的「单位 PK」。可以先选任意一方。按阵营浏览或输入中英文名搜索，也可以从军表库复制完整编组。
2. 两侧的「新增联合单位」使用相同的选择器，只列出当前可以合法加入的成员。辅助角色可能要先加入护卫才能开始。点击两队中间的箭头交换攻守。
3. 点「人数与配装」调整编制、换装和档位。点「团策与强化」选择适用项。展开「进攻武器」可减到 0 件或调整同一阶段的顺序。依次选择阶段、距离、攻防条件和手动修正。
4. 点「开始 PK」。查看期望扣血、期望击杀和满血清队概率。点柱子、拖滑块或按加减查看「至多、恰好、至少」。例如要查两次伤害合计不超过 4 的概率，把两次攻击一同纳入本轮，再在伤害分布选 4，读「至多」。
5. 临时设置保留到当前页面关闭或刷新。PK 使用独立副本，修改不会写回军表。「重置」后可以立即撤销。

伤害与击杀按实际承伤顺序结算，计入减伤、不怕疼、溢出及整队血量上限。命中、造伤和保护成功展示整轮武器的潜在次数，按每阶段目标满编时的属性计算，不因目标提前阵亡截停。保护成功按初始承伤档，精准指向角色时按角色档。直接致命伤只进入伤害、击杀等结果。在组合阶段，实际伤害仍按射击后的存活情况继续近战。

### 更新数据和更新应用

| 需求 | 操作 |
| --- | --- |
| 规则调整、单位或分数有变化 | 在实战库首页点 **更新数据**。有兼容新版时会自动下载、核验并重算军表，已是同版时只查索引。 |
| 想继续按上一版打比赛 | 点 **数据包 → 回退上一版**。再次进入可恢复较新版。保留最近两个数据版本，军表共用同一份，切换时不撤销玩家的编辑。 |
| 更新编辑器或计算引擎 | 点顶栏的 **检查更新**。应用会查询 GitHub 最新正式版，提供[发布页直达链接](https://github.com/Harugasuki1104/roster-lab/releases/latest)。安装和替换文件仍由用户决定。 |
| 从旧版升级 | 安卓可直接覆盖安装，保留原有数据选择。原实战库为 1.6.2 时，点「使用内置 1.6.3」即可离线切换。HTML 用户先在旧文件里导出 JSON 再打开新文件。如果原军表没有自动显示，导入先前的备份。 |

普通数据更新无需等待本仓库发版。社区包的发布可能晚于官方 FAQ，包版本变化也可能只是修正录入错误。请看「数据包」中的**规则日期**和**社区数据包版本**。新机制、数据格式大改、地图手册及换版仍可能需要更新应用。用户导出的随身版保持原有快照。

- 内置数据源为 [wh40kdc 1.6.3](https://pypi.org/project/wh40kdc/1.6.3/)，源文件约 2.39 MB，含 30 份阵营价目、36 个阵营与战团选项、1,015 张有分值的常规单位卡、4,857 个武器档位。后续数量随数据源变化。未收录传奇与仅限巡逻队的卡，保留英文名和部分中文别名。详见[数据与校验记录](PACKS.md)。
- 无法直连时，可在「数据包 → 数据范围与离线导入」下载原始压缩包，再点「选择已下载的压缩包」。无需解压。已固定摘要的 1.6.2 和 1.6.3 可离线验证，旧版无法覆盖新版，更新版要先在本机取得 PyPI 校验记录。
- 「更新数据」访问 PyPI 版本索引和文件服务，「检查更新」访问 GitHub 的公开版本接口，首次点「高清原图」访问 Warhammer Community 文件服务。只在用户点击时请求，服务器可见常规网络信息。应用不发送军表、备份或设备标识。安卓只申请联网权限，仍提供[无联网权限的 v0](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0)。
- **[Powered by 40kdc-data](https://40kdc.alpacasoft.dev/)** · © 2026 Alpaca Software 与 40kdc 社区贡献者。社区整理内容采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，构建和本机更新时会筛选数值、转换配装和地图、应用已核对的修正并补充中文别名。原作和商标权利保留，详见[声明](NOTICE.md)。

### 生成矩阵

1. 在「军表库」给两张表分别点 A 和 B。点「攻防矩阵 → 生成攻防矩阵」。
2. 选择射击、近战、射击加近战或警戒，切换进攻方向和指标。点击格子查看伤害分布和武器贡献。要固定一队看整表，在生成结果后点上方「单队对比」，或点行名、列名。宽屏、窄屏均可用。
3. 固定一次结果，再改射距、掩体、指挥重投或条件能力。第二行展示与对照的差值。
4. 想改编成时，点军表名称，调整人数、装备或领导和辅助关系。也可从空表开始或粘贴黑图书馆格式的中文文本。

**示例军表**　「数据包」可切换至独立演练库，包含五份原创演练军表、20 张虚构单位卡。首页「赛事参考」有五份 2026 年 12 月的战绩摘要与原表链接。实战库第一次打开时另建五份小型试算军表，分别来自星际战士、帝皇禁军、欧克蛮人、混沌星际战士和钛帝国。这些是试算组合，与赛事军表分开。也可以导入有权使用的自制数据包。项目未打包 Games Workshop 规则原文、官方插画、完整第三方数据库、选手名单或用户军表。

## 任务地图

选好两份军表后打开「任务地图」，或直接选择双方的任务颜色。可以在 15 种配对、每组 A / B / C 三张布局间切换。按主办方指定选图，未指定时可协商随机。攻守方与所选任务的颜色独立。

- **高清原图**　首次点地图上方的按钮，从 Warhammer Community 读取英文手册（约 19.5 MB）。验证通过后直接显示当前布局。有本机缓存时，再次进入会默认打开原图，断网也能切图。点「看大图」可旋转、放大和拖动，点「整页」或「图例」可查说明。
- **摆放尺寸**　不下载手册也能看全套布局。细格 1″，粗格 4″，默认在半场显示距桌边的尺寸，另一半旋转 180° 摆放。第 36 页的两块中央底板有偏移，分别标注。点底板可看两个角的距离，再点返回半场。只有「地形编号」视图用字母指示内置图的组件。
- 原创图表采用社区坐标和标称尺寸。建筑与标记为示意。现场请按赛事规定及 [2026 年 12 月 9 日英文版 Event Companion](https://assets.warhammer-community.com/eng_09-12_warhammer40k_event_companion-nhuujbdwr1-bkjc4crzf4.pdf#page=7) 第 9 至 53 页核对。当前地图库独立于单位价目更新。
- 若浏览器无法直读，可下载同版 PDF 并用「选择本机 PDF」打开，桌面端也可以直接拖到地图上。手册只保存在本机，可随时移除。备份和随身版不含 PDF。
- **安卓兼容性**　v0.2.4 修复部分旧版系统 WebView 导入失败或只显示白页的问题。APK 使用系统 WebView，切换默认浏览器不会更换应用内的阅读器。请直接覆盖安装后重试。手选文件后页面会回到地图。若仍有问题，可点地图右上角的手册页码，并在反馈时附上错误提示。无需清除应用数据。

## 本地数据与备份

- 点「数据包 → 下载 JSON 模板」可制作自己的卡片。导入前请阅读[字段说明](PACKS.md)。同一数据包更新时保持其 `id` 不变。不同数据包的军表分别存储。
- 「备份与恢复」导出的 JSON 保存军表和配装。换机时，先在新设备载入匹配的数据包，再导入军表备份。请保留原始数据包文件。
- 浏览器使用 IndexedDB 与本地存储。文件路径、浏览器和系统文件提供程序可能影响存档可见性。安卓应用有独立存储。清除应用数据、卸载或更换设备前请导出 JSON。
- 「随身版 HTML」可包含当前数据包和军表原文。独立矩阵也含所选军表的部分数据。分享前请核对个人信息和内容授权。应用没有分析脚本，不请求共享存储权限。外部资料链接需要主动点击。

## 计算范围

矩阵的每一格都从满编和满血独立计算，默认已满足视线和接战条件。期望扣血受目标剩余生命限制，模型间的伤害溢出按攻击类型处理。概率引擎按骰子分布逐步结算，含可用的进攻和防守重投。武器属性、关键词、卡片效果和已实现的条件决定结果。

矩阵未模拟移动、视线、冲锋成功率、反击、复活或一整场的资源消耗。部分特殊技能、混编分伤、临时随从和自定义编军需要人工核对。收录了技能名称也可能尚未实现对应效果。请以「计算范围」和单元格明细为准。

## 构建和测试

需要 Python 3.11+。含内置数据的构建和测试还需 Node.js 22+。源码树不保存社区原始数据。直接运行 `python build.py` 可生成演练版。复现正式版时，将环境变量 `ROSTERLAB_EMBED` 设置为仓库外 `wh40kdc-1.6.3.tar.gz` 的绝对路径，或显式设置为 `--fetch`，按固定地址和摘要获取该包。使用本地文件时可离线构建。

```sh
node --test
python build.py
```

浏览器测试需要 Python Playwright 和 Chromium，或设置 `CHROME_PATH`。`browser_test.py`、`source_browser_test.py` 和 `update_browser_test.py` 分别重建演练版。另将 `ROSTERLAB_ARCHIVE` 指向原始 `wh40kdc-1.6.2.tar.gz`，可测试旧包导入、模拟 FAQ、空间不足和回退。用本地 1.6.3 文件设置 `ROSTERLAB_EMBED`，再运行 `python bundled_browser_test.py` 重建并验证内置版。发布前最后运行含内置数据的构建，输出在 `dist/`。

内置版构建完成后，可分别运行 `python roster_browser_test.py`、`python enhancement_browser_test.py`、`python card_browser_test.py` 和 `python ride_browser_test.py`，检查移动端编辑、强化武器、资料卡、自由配装与射击孔。

可选的离线地图回归测试使用同一份内置版 HTML。把 `ROSTERLAB_GUIDE` 指向本机的对应英文手册，运行 `python guide_browser_test.py`。它先测试红 × 青的布局 C，再重载页面，逐一检查 45 张布局中两方部署区和地形的颜色。测试不下载或复制手册到源码目录。

构建 APK 需要 JDK 21、Android SDK Platform 36、Build Tools 36.0.0，以及 `JAVA_HOME` 和 `ANDROID_HOME`。若使用自有签名库，请通过环境变量指定 `ROSTERLAB_KEYSTORE`、`ROSTERLAB_PASSWORD` 和可选的 `ROSTERLAB_ALIAS`，再运行 `python apk.py`。Windows 首次本地签名也可运行 `python apk.py --init-signing`。后续请保留并复用原签名，切勿提交密钥。自签名版本无法直接覆盖由另一密钥签名的版本。

## 项目信息

开发者为 **OpenAI Codex（AI 编程助手）**，功能需求与发布由 [Harugasuki1104](https://github.com/Harugasuki1104) 提供和管理。源码与原创演练数据按 [MIT 许可证](LICENSE) 提供。第三方商标、资料与用户导入内容保留各自权利。详见[声明](NOTICE.md)。

这是独立、非官方的爱好者项目，与 Games Workshop 及赛事主办方没有隶属、赞助或认可关系。请对照活动采用的正式规则和数据卡。

---

## English

**Roster Lab** is a local-first tabletop roster editor and combat probability calculator. The single-file HTML and the Android app use the same editor and calculation engine. The interface is in Simplified Chinese. Search for units by Chinese or English names. The built-in data shows Chinese captions alongside the original English names for units, weapons and firing modes. These labels are unofficial. Some abilities, detachments and future entries retain their original names. You can build rosters and compare units offline without a login or AI service.

### Get started

1. Download the [HTML or signed Android APK](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0.2.8). Open the saved HTML in a modern desktop or Android browser. The APK requires Android 8.0+ with Android System WebView 100+.
2. Both release assets start offline with a compiled [wh40kdc 1.6.3](https://pypi.org/project/wh40kdc/1.6.3/) snapshot and all 45 board layouts. An existing data choice is preserved. Use **使用内置 1.6.3** to switch from 1.6.2 without downloading anything.

3. In **军表库**, assign two rosters to **A** and **B**. Open **攻防矩阵** and select **生成攻防矩阵**.
4. Switch attack direction, combat phase and metric. Select a cell for a damage distribution and weapon breakdown. Pin a result, then adjust range, cover, command rerolls and available rule options.
5. Use **单队对比** above the generated matrix or select a row or column header to rank all matchups for one unit on desktop or mobile.
6. Edit model counts, loadouts and attached characters. Build from scratch or paste a supported Chinese roster export.

The real library includes five small example groups. The separate training library contains 20 fictional cards and five practice rosters. **赛事参考** links to five tournament lists. The 9 December 2026 rules snapshot has 1,015 priced regular cards, 4,857 weapon profiles, 30 price lists and 36 faction or chapter choices. Legends and Combat Patrol exclusives are excluded. Many names remain in English. Check [coverage and known exceptions](PACKS.md).

### Equipment and transports in v0.2.8

Install the signed APK over the previous release. The local v0.2.8 build is identical. Before changing HTML files, export a JSON backup from **备份与恢复** in the old copy. JSON preserves transport assignments.

- Mobile editing opens on the unit list. Filter by HQ status and unit keywords, then add multiple units. Tap a weapon name for its profiles. Each +/− button changes one count. The editor flags loadout conflicts while keeping recognized weapons available for calculation.
- Data cards and enhancement options include Chinese summaries. Check the calculation details for implemented effects. Select the main melee weapon per bearer, including supported enhancement weapons. Extra Attacks remain active.
- Open **单位列表 → 搭乘与射击孔** to choose a transport, assign passengers and save. Choose weapons manually or automatically. The matrix keeps the original units and adds a Firing Deck option. During your Shooting phase, the carrier and borrowed weapons share vehicle rerolls. Passenger unit abilities do not transfer. Only the vehicle counts for melee, Overwatch and defence. These are alternative outcomes. Do not add them together.

### Unit PK

Open **单位 PK** in the desktop header or the middle of the mobile navigation bar. Pick the attacker and defender from a searchable faction list or copy an existing group. **新增联合单位** limits the same picker to valid attachments. Edit sizes, profiles, equipment, detachments, weapon counts, order and modifiers, then press **开始 PK**. The centre arrow reverses the matchup. Session-only changes leave saved rosters intact.

Select a bar or threshold to inspect exact, upper-tail and lower-tail probabilities. Wounds lost and models slain use actual sequential allocation and are capped by the target. The hit, wound and successful-save charts describe the full declared volley against the initial profile in each phase, even if the target would die early. Precision can select the character profile. Direct mortal wounds affect damage and casualties only.

**[Powered by 40kdc-data](https://40kdc.alpacasoft.dev/)** · © 2026 Alpaca Software and 40kdc community contributors. Their enrichment data is available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Build-time and local processing select fields, convert equipment, prices and geometry, apply reviewed fixes and add Chinese search aliases. Underlying works and trademarks retain their respective rights.

### Updating rules and software

- **更新数据** checks PyPI on demand. Compatible changes to prices, profiles and supported equipment do not require a new HTML file or APK. If the same version is installed, the app skips the archive. A package update may fix community data without changing the rules date. Community releases may lag behind official FAQs.
- **数据包 → 回退上一版** switches to the previous locally stored dataset. **恢复较新版** brings the newer one back. Both use the same roster library and recalculate points while preserving manual overrides. Check any newly flagged loadouts.
- **检查更新** checks the [latest GitHub release](https://github.com/Harugasuki1104/roster-lab/releases/latest) for an application update. A new edition, incompatible schema, new rule mechanic or map handbook may require new software. Android users can install over earlier official builds including v0.2.2. Export a roster backup before changing the HTML filename or location.
- No background requests, account or telemetry. User actions retrieve release metadata from PyPI or GitHub, or the optional Event Companion from Warhammer Community. Archives are fetched only from PyPI's file host, verified against their published SHA-256 digest and decoded locally. No downloaded code runs. Offline import accepts the baseline archive or an archive whose metadata was previously obtained. The APK requests only INTERNET. The [original v0 build](https://github.com/Harugasuki1104/roster-lab/releases/tag/v0) retains its offline-only permissions.

### Mission maps

**任务地图** supports manual colour selection and roster pairings. Each of 15 pairs has three layouts with objectives, deployment, footprints, structures and area grouping. The built-in **摆放尺寸** view has one-inch grid lines, heavier lines every four inches and measurements for one half of the board. Both offset central footprints on page 36 are measured independently. Tap a footprint to show two corners. Rotate, zoom or open **看大图**. The original diagrams use community coordinates and nominal sizes. Check event-specific decisions against [Event Companion pp. 9–53](https://assets.warhammer-community.com/eng_09-12_warhammer40k_event_companion-nhuujbdwr1-bkjc4crzf4.pdf#page=7).

Tap **高清原图** to fetch the English handbook (about 19.5 MB) directly from Warhammer Community. The app checks the file and shows the selected layout at high resolution. The next visit defaults to this view if the local copy is available. If the browser blocks a download, open the same PDF using **选择本机 PDF**, or drag the file onto the map on desktop. The handbook is optional, stays on the device and is excluded from releases, portable exports and backups.

Version 0.2.4 fixes failed imports and blank maps on older Android WebViews. The APK uses the system WebView independently of the default browser. Install the update over the previous APK to keep existing rosters. Selecting a local file on a phone now brings the map back into view. Errors identify the failing step. The page link opens the handbook externally.

To run the optional offline map regression test, build the bundled HTML, set `ROSTERLAB_GUIDE` to a matching local handbook and run `python guide_browser_test.py`. It checks page 32, reloads the document and verifies visible deployment zones and terrain on all 45 maps.

### Data, privacy and limits

Use **数据包** to import a [local JSON pack](PACKS.md). Keep the pack ID stable between updates. Use **备份与恢复** to export your rosters. A backup stores roster choices and requires its matching pack. Keep both files. Browser storage may change with browser profile, file location or document provider. Android has its own library. Export before clearing storage, updating, changing devices or uninstalling. A portable HTML export may include an imported pack and the original pasted text. Check rights and privacy before sharing any export.

Every matrix cell starts at full strength. The engine propagates discrete dice distributions to estimate actual wounds removed, models destroyed and the probability of wiping the full unit. It assumes legal line of sight and engagement. Movement, charge success, fight sequencing, resurrection and whole-game resource management are outside the model. Card names alone do not activate rules. Review the calculation notes and conditional effects for your matchup.

### Build and verify

Use Python 3.11+ and Node.js 22+. Run `python build.py` for a demo build. For the offline release, set `ROSTERLAB_EMBED` to an external wh40kdc 1.6.3 sdist path or explicitly set it to `--fetch` to retrieve and verify that pinned version. Use the path for full offline tests. Set `ROSTERLAB_ARCHIVE` to a local 1.6.2 sdist for legacy tests and run `node --test`. Python Playwright tests require Chromium or `CHROME_PATH`. Run `python browser_test.py`, `python source_browser_test.py` and `python update_browser_test.py` before `python bundled_browser_test.py`. The first three build a demo. The last one rebuilds the offline release in `dist/`.

The Android build needs JDK 21, Android SDK Platform 36 and Build Tools 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME`. Provide your own keystore with `ROSTERLAB_KEYSTORE`, `ROSTERLAB_PASSWORD` and optionally `ROSTERLAB_ALIAS`. Run `python apk.py`. Windows users may generate a local key once with `python apk.py --init-signing`. Keep the key private and reuse it for upgrades. Builds signed with a different key cannot update the release in place.

For the bundled build, also run `roster_browser_test.py`, `enhancement_browser_test.py`, `card_browser_test.py` and `ride_browser_test.py` with Python to check mobile editing, weapon selection and Firing Deck results.

### Credits and license

Developed by **OpenAI Codex**, an AI coding assistant. Product direction and publishing by [Harugasuki1104](https://github.com/Harugasuki1104). The original software and practice data are distributed under the [MIT License](LICENSE). See [NOTICE.md](NOTICE.md) for third-party rights and attribution. This independent fan utility is unaffiliated with and not endorsed by Games Workshop or event organizers.

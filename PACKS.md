# 数据包 / Local data packs

## 获取和更新实战数据

- **首次安装**　v0.2.8 正式版内置经过筛选、转换和压缩的 1.6.3 数据及 45 张离线布局。已有选择保持不变。使用 1.6.2 的用户可在「数据包」点击「使用内置 1.6.3」。演练库和手动导入的军表库保持独立。无可写存储时可临时使用内置数据，请及时导出军表。
- **更新**　在实战库首页或「数据包」里点「更新数据」。同一版本只核对 [PyPI 索引](https://pypi.org/pypi/wh40kdc/json)。发现更高且兼容的版本时，自动切换并按新价目重算。同一版应用可以经历多次 FAQ。
- **离线使用**　实战库存储在设备上。未联网时可在「数据包」选择「回退上一版」或「恢复较新版」。两版共用玩家最新的军表编辑。若需找回某次编辑，请用「备份与恢复」。
- **直接下载失败**　如果版本索引读取成功，可按错误页的链接在浏览器中下载原始压缩包，然后点「选择已下载的压缩包」。也可在离线设备导入[基础版原文件](https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz)。本机未知的新包需要先读取 PyPI 校验信息。无需解压。
- **应用升级**　顶栏「检查更新」只查询原仓库的[最新正式版](https://github.com/Harugasuki1104/roster-lab/releases/latest)，不下载或执行远端应用代码。

### 本地更新如何判定

1. [版本筛选](app/source-index.mjs)只读取 `wh40kdc` 的当前公开发行记录。接受不低于基础版的 `1.x.y` 三段稳定版本，跳过安装同版本，拒绝撤回版本、同版本摘要冲突、网络降级和不兼容主版本。若最新版本不兼容，保留当前库并提示检查应用更新。
2. [文件校验](app/online-source.mjs)只从 `files.pythonhosted.org` 的指定项目路径读取源码包。校验地址、长度和 PyPI 发布记录中的 SHA-256，按精确路径提取唯一所需文件 `src/wh40kdc/_bundle.json`，不安装、导入或运行包内代码。索引最多 1 MiB，压缩包最多 8 MiB，内层 JSON 最多 24 MiB。1.6.2 和 1.6.3 还内置 JSON 校验值。新版在首次核验整包后计算并记录内部摘要。
3. 规则日期取自 11 版当前有价单位引用的版本。数据包发布时间和规则日期分开处理。核对结构、卡片数量、编制和示例军表，并试算用户军表的副本。只对与核对记录相符的原始字段和替代字段应用[特定修正](app/source-review.mjs)。新数据结构异常或单位数突然减少超过 5% 时暂停替换，保留旧版本。
4. [本地存储](app/pack-store.mjs)通过单次 IndexedDB 事务切换选择和当前、上一版缓存。更新中断、摘要不符、空间不足或其他窗口先行切换时，不改当前实战库。自动更新不会降低包版本或规则日期，只有用户主动选择回退才能切换到旧数据。
5. [安卓网络层](android/Downloads.java)只提供固定的 GitHub 与 PyPI 版本查询、基础文件、指定的英文赛事手册和最近一次 PyPI 索引指向的下载。WebView 的一般网络加载仍然关闭。两端都不会在启动、离线编辑或计算时自动联网。

### 内置版和兼容范围

[数据范围与字段检查](app/source-scope.mjs)先筛选当期有价单位，再读取配装。1.6.3 的传奇工事 Mekboy Workshop 缺少武器列表，不再影响其他单位。对于范围内条目，只有独立装备信息也确认无武器时才允许缺省列表。缺失关键战斗数据会暂停切换并提示核查对象。更新单位库不会覆盖随程序发布的地图。

上一版 1.6.2 仍可用作离线基础版，两个版本的规则日期均为 2026-12-09。压缩包版本顺序与规则日期分别核对。

| v0.2.8 内置版来源 | 内容 |
| --- | --- |
| 数据源 | [Powered by 40kdc-data](https://40kdc.alpacasoft.dev/) · [wh40kdc 1.6.3](https://pypi.org/project/wh40kdc/1.6.3/) |
| 对应版本 | 11 版，2026-12-09，MFM 1008。此表仅记录初始核对结果。当前版本可在「数据包」查看。 |
| 文件 | `wh40kdc-1.6.3.tar.gz`，2,388,999 字节 |
| SHA-256 | `57187e491d570d678758a2b5b56bf7d2c0fd63660f7a165c2f68a6b59346174a` |
| 处理 | 只读取经过校验的 `_bundle.json`，不安装 Python 包，不运行下载内容。保存转换后的数据，不保存原压缩包。 |
| 覆盖 | 30 份价目表、36 个可选阵营及战团、1,015 张有价单位卡、4,857 行武器档。不同单位的同名档按各卡分别计数。 |

### 实战库的交叉核对

- [转换器](app/source-convert.mjs)以阵营和单位标识关联武器、编制、领导、辅助、团策与强化。常规星际战士继承本阵价目，帝国特勤单列联军分数。排除巡逻队专用和无分值条目。中文别名以兼容常用军表为主。可按英文原名搜索其他单位。
- [换装适配](app/source-kit.mjs)将装备槽转换成模型级选项，区分武器档、成组武器、全队统一换装和人数限额。武器名称匹配后仍要检查数量和携带者，原文缺装时不会自动补武器。
- [版本修正](app/source-review.mjs)依据同版资料对照，限指定条目复用下载包内部已核实相同的字段。例如[神鸟歼灭者](https://www.tacticalreroll.com/factions/adeptus-custodes/caladius-annihilator-grav-tank/)的特保、[蛮兽无畏](https://www.tacticalreroll.com/factions/space-marines/brutalis-dreadnought/)的防御档、部分兽人单位的特保和先锋老兵的等离子档位。核对参考还包括[官方规则与价目表](https://40k-rules.warhammer-community.com/zh)、[Wahapedia](https://wahapedia.ru/wh40k11ed/) 和 [Tactical Reroll](https://www.tacticalreroll.com/)。社区站点间可能共用资料。自动测试验证程序行为，不能证明每个数值和特殊规则都正确。
- Wolf Guard Headtakers 的来源仍标为预发布，同人数带不带猎狼的价格不全。请核对原卡并手动指定。分裂或复活后新增模型、特殊阵营组合、少数单位的条件装备、强化和技能可能需要人工处理。请看军表提示和矩阵的「计算范围」。赛事判定以对应规则和主办方为准。
- 实战、演练、手动导入各自保留军表。下载后可从「数据包」切换。下载异常、校验摘要不符、浏览器存储不足或另一窗口已切换时，当前选择和缓存保持不变。备份 JSON 不含数据库。换机时先恢复匹配的数据源再导入军表。

**本机地图**　内置 45 张布局由程序绘制。点击「高清原图」时，浏览器向官方文件服务请求指定字节范围，安卓端通过限定的本地路径读取同一官方文件。仅接受 [指定的手册版本](app/battlefields.mjs)。[阅读器](app/guide-file.mjs)校验长度与 SHA-256，确认页数后在本机显示，并把手册存入单独的 IndexedDB。清除浏览器数据或更换存储环境后可能需要重新下载。

**中英文显示**　[名称词表](app/zh-lexicon.mjs)和[显示与搜索](app/labels-zh.mjs)独立于数据包。新旧社区包按当前卡片可用装备建立中文反查，单位 ID、英文档位与分数保留。未知名称使用原文。已修正源数据以排除列表表达的「反非巨兽且非载具」条件，旧缓存中相应的三个损坏关键词在读取时修复。

**何时需要更新程序**　普通分数、单位、武器和已支持的装备规则由社区包更新。全新机制、数据格式或主版本变化、译名补充和地图手册需要单独核对。只有相关程序逻辑或内置资源改变时才需发布新版 HTML 和 APK。维护者可将 `ROSTERLAB_ARCHIVE` 指向 1.6.2、`ROSTERLAB_EMBED` 指向 1.6.3 的原始压缩包，运行 `node --test` 和 `python update_browser_test.py`。仅在重新核对后调整 `source-review.mjs` 中的修正指纹。请勿提交上游压缩包、JSON、玩家军表或随身版。

## 手动制作数据包

1. 在标准版首页打开「数据包 → 下载 JSON 模板」。用纯文本编辑器修改后，以 UTF-8 编码保存。也可复制 [demo.json](demo.json)，把保留标识 `starter` 改成自己的 `id`。
2. 给每个阵营和单位使用稳定的英文小写标识。修改规则时保留相同的包、阵营和单位标识。改动名称、模型、武器或换装条件后，请检查旧军表的重新匹配提示。
3. 从「数据包 → 导入本地数据包」打开文件。确认标题、卡片数量和版本。载入后在「资料库」检查属性，再试建一张军表。
4. 多个数据包的军表分别保存。当前设备分别缓存实战数据、最近载入的一份手动包和内置演练包，切换前请保留外部包文件。军表备份不含整包数据，导入顺序为先数据包，再从「备份与恢复」导入军表。

## Minimal example / 最小示例

```json
{
  "format": "rosterlab:kit:1",
  "id": "home-range",
  "title": "试验靶场",
  "version": "v1",
  "date": "2026-12-28",
  "factions": [
    {
      "id": "dawn",
      "name": "晨光队",
      "sample": {"name": "清晨演练", "units": ["guide", "line"]},
      "units": [
        {
          "id": "guide", "name": "引路人", "points": 60,
          "keywords": ["INFANTRY", "CHARACTER"], "leads": ["晨光哨兵"],
          "t": 4, "sv": 3, "inv": 5, "w": 4,
          "weapons": [
            {"name": "信标棍", "range": 0, "a": 4, "skill": 3, "s": 5, "ap": -1, "d": 2}
          ]
        },
        {
          "id": "line", "name": "晨光哨兵", "count": 5, "max": 10,
          "points": 75, "extraCost": 15, "t": 3, "sv": 4, "w": 1,
          "weapons": [
            {"name": "曙光枪", "range": 20, "a": 2, "skill": 4, "s": 4, "ap": 0, "d": 1},
            {"name": "辰星炮", "range": 24, "a": "D3", "skill": 4, "s": 7, "ap": -2, "d": 2, "traits": ["Heavy"], "replaces": "曙光枪", "per": 5, "cost": 10},
            {"name": "短枝", "range": 0, "a": 1, "skill": 4, "s": 3, "ap": 0, "d": 1}
          ]
        }
      ]
    }
  ]
}
```

| 字段 / Field | 含义 / Meaning |
| --- | --- |
| `format` | 手编格式为 `rosterlab:kit:1`。简明格式使用一个基础团策与固定任务。Compact packs use one practice detachment and mission. |
| `id` | 用小写字母开头，后续用小写字母、数字或短线，最多 64 字符。Stable lowercase slug. Reserve `starter` for the bundled pack. |
| `sample.units` | 选填。按顺序引用同阵营单位 id。第一名人物默认为主将。Optional roster of local unit IDs. First character becomes warlord. |
| `count` / `max` | 默认与最大人数。缺省为单模型、不可扩编。Starting and maximum sizes. |
| `points` / `extraCost` | 默认编制分数与每增加一人的费用。Base points and cost per additional model. |
| `t` / `sv` / `w` / `inv` | 韧性、护甲、每模型生命与可选特保。阈值只写数字。Toughness, save, wounds and optional invulnerable save. |
| `leads` / `supports` | 领导与辅助分别列出允许联合的护卫队名称。Use exact bodyguard names for leader and support roles. |
| `range` / `skill` | 英寸数，0 表示近战。命中为 2 到 7，自动命中用 0 并加 `Torrent`。Range in inches, zero for melee. Hit threshold or zero with `Torrent`. |
| `a` / `s` / `ap` / `d` | 攻击次数、力量、穿甲和伤害。A、D 可用整数或 `D3`、`2D6+1` 一类表达式。Attacks, strength, AP and damage. |
| `quantity` / `replaces` / `per` / `cost` | 每个模型的件数、被替换的基础武器、每多少人允许换一份、每件费用。Quantity per bearer, base item, size interval and fee per item. |
| `traits` / `core` | 武器特性与单位关键词数组。仅引擎支持的特性会生效。Weapon traits and unit abilities, limited to implemented hooks. |

## English workflow

The HTML and APK update their 11th-edition data separately from the software. Release v0.2.8 includes a compressed offline 1.6.3 snapshot and 45 board layouts. Existing data choices are preserved. From 1.6.2 choose **使用内置 1.6.3** for an offline upgrade. The converter filters out-of-scope records before checking equipment and rejects missing essential stats. Choose **更新数据** to check the [PyPI project index](https://docs.pypi.org/api/json/) on demand. Only a current, unwithdrawn, stable 1.x source release with an allowed URL, matching size and published SHA-256 is eligible. A valid update must also pass edition, composition, schema and roster checks. Both 1.6.2 and 1.6.3 have pinned inner digests. No archive code is executed. The rules date comes from the referenced dataset, not the package timestamp.

A single transaction commits the new cache and selection. **数据包 → 回退上一版** switches to the previous data offline. **恢复较新版** reverses that choice without deleting newer roster edits. **选择已下载的压缩包** uses the baseline or previously obtained package metadata. **检查更新** checks GitHub for application releases. Significant format or engine changes may still require an app release. The bilingual label dictionary is independent of the data archive. Equipment aliases are scoped to individual cards. The optional handbook is fetched only on request, checked by size, SHA-256 and page count, and cached separately on the device.

**[Powered by 40kdc-data](https://40kdc.alpacasoft.dev/)** · © 2026 Alpaca Software and 40kdc community contributors. Community enrichment is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Local changes include field selection, conversion, limited Chinese aliases and [version-specific corrections](app/source-review.mjs). See [notices](NOTICE.md) for rights and sources.

The baseline version has 1,015 priced unit cards, excluding Combat Patrol exclusives and Legends. The app checks native versus allied prices, shared loadouts, model limits and attack modes. Previously reviewed corrections are conditional on exact matching inputs. Wolf Guard Headtakers has incomplete price tiers in the baseline. Verify conditional abilities, upgrades and warnings against the relevant rulebook.

Download a template from **数据包 → 下载 JSON 模板** or copy `demo.json` and change its reserved ID. Edit the UTF-8 JSON document and choose **数据包 → 导入本地数据包**. Review counts and confirm. Check unit profiles in **资料库** before creating rosters. Keep a copy of the original pack. The app separately stores one manual pack, the downloaded data and the built-in set. Libraries are separated by pack ID. If you replace the active pack, reload its previous file to access the previous library. An exported roster backup is a separate file. Import its matching pack first.

## 开发者说明 / Developer notes

完整格式 `rosterlab:pack:1` 分离 `points.factions`、`cards`、`links`、`aliases`、`kits`、`eligibility` 和可选的 `events`。适用于单价分档、混装模型、条件换装和独立翻译。接口见 [pack-schema.mjs](app/pack-schema.mjs) 与 [registry.mjs](app/registry.mjs)。完整格式仍会演进，导入前建议备份。

The expanded format separates prices, model profiles, matching tables, loadout constraints, upgrades and optional bundled presets. See the schema and registry above. This format is experimental. The reader accepts data-only JSON up to 12 MiB and rejects unsupported markup. It does not download code, follow URLs or run scripts from the pack. Import only files from trusted sources whose contents you have permission to use. Test a new pack on a backup before replacing a working dataset.

# 数据包 / Local data packs

## 一键获取实战数据

在标准版首页点「一键获取真实数据」。需要网络和可写入的浏览器存储。下载后应用只在本机解析、校验和保存所需字段，重新打开无需联网。网络异常时，先用其他浏览器或设备[下载原始压缩包](https://files.pythonhosted.org/packages/b8/e6/f2fe24f83b582aeec2a205a88147b44d5f9ab5d274d00a08adcce9c91185/wh40kdc-1.6.2.tar.gz)，再点「数据包 → 选择已下载的压缩包」。不要解压或修改文件。

| v0.2.0 | 核对信息 |
| --- | --- |
| 数据源 | [Powered by 40kdc-data](https://40kdc.alpacasoft.dev/) · [wh40kdc 1.6.2](https://pypi.org/project/wh40kdc/1.6.2/) |
| 对应版本 | 11 版，2026-12-09，MFM 1008。此版本固定使用经过验证的快照，「重新下载」不会自动跨 FAQ 换版。 |
| 文件 | `wh40kdc-1.6.2.tar.gz`，2,358,249 字节 |
| SHA-256 | `4f396137cc088c670ec78bdd405a2e1a04df012db885557b2832d00f9bd90dd8` |
| 处理 | 只读取经过校验的 `_bundle.json`，不安装 Python 包，不运行下载内容。保存转换后的数据，不保存原压缩包。 |
| 覆盖 | 30 份价目表、36 个可选阵营及战团、1,015 张有价单位卡、4,857 行武器档。不同单位的同名档按各卡分别计数。 |

### 版本核对记录

- [转换器](app/source-convert.mjs)以阵营和单位标识关联武器、编制、领导、辅助、团策与强化。常规星际战士继承本阵价目，帝国特勤单列联军分数。排除巡逻队专用和无分值条目。中文别名以兼容常用军表为主。可按英文原名搜索其他单位。
- [换装适配](app/source-kit.mjs)将装备槽转换成模型级选项，区分武器档、成组武器、全队统一换装和人数限额。武器名称匹配后仍要检查数量和携带者，原文缺装时不会自动补武器。
- [版本修正](app/source-review.mjs)依据同版资料对照，限指定条目复用下载包内部已核实相同的字段。例如[神鸟歼灭者](https://www.tacticalreroll.com/factions/adeptus-custodes/caladius-annihilator-grav-tank/)的特保、[蛮兽无畏](https://www.tacticalreroll.com/factions/space-marines/brutalis-dreadnought/)的防御档、部分兽人单位的特保和先锋老兵的等离子档位。核对参考还包括[官方规则与价目表](https://40k-rules.warhammer-community.com/zh)、[Wahapedia](https://wahapedia.ru/wh40k11ed/) 和 [Tactical Reroll](https://www.tacticalreroll.com/)。社区站点间可能共用资料。自动测试验证程序行为，不能证明每个数值和特殊规则都正确。
- Wolf Guard Headtakers 的来源仍标为预发布，同人数带不带猎狼的价格不全。请核对原卡并手动指定。分裂或复活后新增模型、特殊阵营组合、少数单位的条件装备、强化和技能可能需要人工处理。请看军表提示和矩阵的「计算范围」。赛事判定以对应规则和主办方为准。
- 实战、演练、手动导入各自保留军表。下载后可从「数据包」切换。下载异常、校验摘要不符、浏览器存储不足或另一窗口已切换时，当前选择和缓存保持不变。备份 JSON 不含数据库。换机时先恢复匹配的数据源再导入军表。

**更新快照**　维护者应在仓库外校验新版本，复核上游许可、日期、归档路径、长度、两个 SHA-256、字段映射与例外，再同步修改 [下载配置](app/online-source.mjs)、[Android 固定路由](android/MainActivity.java) 和回归测试。上游包、下载的 JSON、手动军表和用户生成的随身版都不应提交。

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

Select **一键获取真实数据** for the pinned 9 December 2026 snapshot. An ordinary HTTPS GET retrieves the source archive from PyPI. The app verifies the pinned size and both SHA-256 digests before converting the JSON locally. **数据包 → 选择已下载的压缩包** accepts the unmodified archive without connecting. The release never installs the package or runs its code. A refresh retains the same reviewed version. The previous selection is preserved if a download or validation fails.

**[Powered by 40kdc-data](https://40kdc.alpacasoft.dev/)** · © 2026 Alpaca Software and 40kdc community contributors. Community enrichment is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Local changes include field selection, conversion, limited Chinese aliases and [version-specific corrections](app/source-review.mjs). See [notices](NOTICE.md) for rights and sources.

The 1,015 priced cards exclude Combat Patrol exclusives and Legends. This version checks native versus allied prices, shared loadouts, model limits and attack modes. It applies reviewed corrections to specific saves, weapon modes, drone references and the missing Nob profile. Wolf Guard Headtakers still has provisional prices and incomplete composition-dependent tiers. Verify special rules, upgrades and any warnings before a game.

Download a template from **数据包 → 下载 JSON 模板** or copy `demo.json` and change its reserved ID. Edit the UTF-8 JSON document and choose **数据包 → 导入本地数据包**. Review counts and confirm. Check unit profiles in **资料库** before creating rosters. Keep a copy of the original pack. The app separately stores one manual pack, the downloaded data and the built-in set. Libraries are separated by pack ID. If you replace the active pack, reload its previous file to access the previous library. An exported roster backup is a separate file. Import its matching pack first.

## 开发者说明 / Developer notes

完整格式 `rosterlab:pack:1` 分离 `points.factions`、`cards`、`links`、`aliases`、`kits`、`eligibility` 和可选的 `events`。适用于单价分档、混装模型、条件换装和独立翻译。接口见 [pack-schema.mjs](app/pack-schema.mjs) 与 [registry.mjs](app/registry.mjs)。完整格式仍会演进，导入前建议备份。

The expanded format separates prices, model profiles, matching tables, loadout constraints, upgrades and optional bundled presets. See the schema and registry above. This format is experimental. The reader accepts data-only JSON up to 12 MiB and rejects unsupported markup. It does not download code, follow URLs or run scripts from the pack. Import only files from trusted sources whose contents you have permission to use. Test a new pack on a backup before replacing a working dataset.

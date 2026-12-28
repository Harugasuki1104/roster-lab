# 数据包 / Local data packs

## 快速上手

1. 在标准版首页打开「数据包 → 下载 JSON 模板」。用纯文本编辑器修改后，以 UTF-8 编码保存。也可复制 [demo.json](demo.json)，把保留标识 `starter` 改成自己的 `id`。
2. 给每个阵营和单位使用稳定的英文小写标识。修改规则时保留相同的包、阵营和单位标识。改动名称、模型、武器或换装条件后，请检查旧军表的重新匹配提示。
3. 从「数据包 → 导入本地数据包」打开文件。确认标题、卡片数量和版本。载入后在「资料库」检查属性，再试建一张军表。
4. 多个数据包的军表分别保存。当前设备只缓存最近载入的一份外部数据包和内置演练包，切换前请保留外部包文件。军表备份不含整包数据，导入顺序为先数据包，再从「备份与恢复」导入军表。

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

Download a template from **数据包 → 下载 JSON 模板** or copy `demo.json` and change its reserved ID. Edit the UTF-8 JSON document and choose **数据包 → 导入本地数据包**. Review counts and confirm. Check unit profiles in **资料库** before creating rosters. Keep a copy of the original pack. The app caches one external pack, plus the built-in set. Libraries are separated by pack ID. If you replace the active pack, reload its previous file to access the previous library. An exported roster backup is a separate file. Import its matching pack first.

## 开发者说明 / Developer notes

完整格式 `rosterlab:pack:1` 分离 `points.factions`、`cards`、`links`、`aliases`、`kits`、`eligibility` 和可选的 `events`。适用于单价分档、混装模型、条件换装和独立翻译。接口见 [pack-schema.mjs](app/pack-schema.mjs) 与 [registry.mjs](app/registry.mjs)。完整格式仍会演进，导入前建议备份。

The expanded format separates prices, model profiles, matching tables, loadout constraints, upgrades and optional bundled presets. See the schema and registry above. This format is experimental. The reader accepts data-only JSON up to 12 MiB and rejects unsupported markup. It does not download code, follow URLs or run scripts from the pack. Import only files from trusted sources whose contents you have permission to use. Test a new pack on a backup before replacing a working dataset.

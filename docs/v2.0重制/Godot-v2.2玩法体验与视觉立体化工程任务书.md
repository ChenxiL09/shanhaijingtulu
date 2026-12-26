# 《山海造化轮》Godot v2.2 玩法体验与视觉立体化工程任务书

**文档版本：V2.2**  
**基线版本：`codex/v2.0.0` / tag `v2.1.0`（commit `b3f7bfb`）**  
**目标引擎：Godot 4.8（Forward+ · 1920 × 1080 · HDR 2D · MSAA 2D 2×）**  
**工程目录：`/Users/a1234/project/game_dev/shanhaijing/godot/`**  
**需求来源：2026-12-26 Windows x64 实机试玩反馈（10 项聊天记录 + 7 张截图 + Boss 特殊机制开场与破坏演出）**  
**交付目标：可直接交付给 Codex CLI 或研发团队按里程碑 M1 → M5 逐阶段执行的完整工程规范**

---

## 0. 文档说明与工程红线

本任务书聚焦于解决玩家实机试玩暴露的**三大核心短板**：
1. **局外界面与战斗组件美术完成度不足**：大捷赐礼、山海行旅图、松崖歇息仍以纯文字/纯色按钮为主；造化轮滚轴中间槽格偏白纸简陋；手牌偏扁平缺乏 3D 厚度质感。
2. **空间联动与 Boss 压迫感缺失**：停轮合成新异兽时部位直接在异兽身上切换，缺少“从造化轮飞出拼装”的空间过程；刑天断首、帝江盲转等 Boss 核心机制触发突兀，缺乏专属开场动画与机台破坏演出。
3. **局内关键信息可读性不足**：`破招·水` 与五行相生相克缺乏人话说明；`拨云见日` 弹窗只显示攻防数字看不到上下格具体部位；真灵/古方隐藏配方缺乏听牌预警与触发溯源；`BossDrama` 诗句因键名不匹配实际为空。

### 必须严守的工程红线（Zero Regression）

1. **禁止修改 10 个战斗核心逻辑文件**：
   ```text
   godot/core/combat_reducer.gd
   godot/core/resolution.gd
   godot/core/evaluator.gd
   godot/core/rng.gd
   godot/core/controls.gd
   godot/core/bosses.gd
   godot/core/clash.gd
   godot/core/mechanics.gd
   godot/core/journey.gd
   godot/core/setup.gd
   ```
   不得改变任何伤害、护盾、倍率、五行、掉落、RNG 调用顺序及事件序列。所有新提示/预测均为**纯只读调用**现有计算接口（如 `ShanhaiClash.matchup`、`ShanhaiCombatReducer.project_card`、`ShanhaiResolution.preview`）。
2. **不重新生成黄金回放**（`godot/tests/golden_replays.json`、`godot/tests/run_golden.gd` 保持原样）。
3. **不覆盖或删除现有高清原画**（`godot/assets/art/`、`godot/assets/cards/` 保持 SHA-256 不变）；所有新增地标/机制图层统一放入 `godot/assets/depth/journey/` 或 `godot/assets/depth/boss_fx/`。
4. **不破坏现有 UI 布局断言与点击热区**：12 张满手牌必须在 `145 < x < 1646, 784 < y < 1080` 内；3–5 轴滚轴不得重叠、`vp.size.y == 1100`；手牌 `SubViewport` 保持 `300 × 420` 超采样。
5. **保持画质分级、功能位开关与极速/简约模式兼容**：尊重 `InkDepth.Quality`（高/中/低/自动/Off）、`SaveManager.prefs.simple`、`speed` 倍率及点击加速（`click-to-accelerate`）。所有 Boss 开场演出必须支持**点击跳过**。
6. **避免代码膨胀与重复绘制**：复用新建的 `InkCardWidget` 与 `InkPartTile`；不为每张切片或小卡额外创建 `SubViewport` 泄漏源；不为每帧重复创建网格与材质。
7. **测试隔离**：运行 Godot 测试必须隔离 `HOME`、`XDG_*` 与存档路径，传 `--no-save`。

---

# 第一部分：需求总表与源码根因映射（11 项全覆盖）

| # | 玩家反馈（2026-12-26） | 截图/来源 | 当前源码根因（已核查） | 目标归属里程碑 |
|---:|---|---|---|---|
| **1** | 「大捷赐礼」灵牌入册没有牌面图、兽骨镌入转轮没有部位图，太简陋；需雾山五行风 + 3D 质感 | 图1 `2241_1.jpg` | `godot/scenes/journey/journey_scene.gd` `_render_reward` (L229–L297) 直接创建纯文本 `Button` | **M4**（复用 M2 组件） |
| **2** | 「山海行旅图」地图太简陋，要把遇见的怪/Boss 与奇遇、天工铸炉等图像画出来，雾山五行风 + 3D | 图2 `2242_2.jpg` | `godot/scenes/journey/journey_scene.gd` `_render_map` (L102–L163) 仅绘制纯文字八角按钮 | **M4** |
| **3** | 「松崖歇息」只有文字和绿条，缺少场景图像，且需标明当前血量、恢复血量、恢复后血量 | 图3 `2242_3.jpg` | `godot/scenes/journey/journey_scene.gd` `_render_rest` (L397–L407) 仅有一行按钮 `吐纳调息 · 恢复 40% 气血` | **M4** |
| **4** | 老虎机整体不错，但中间部位格简陋，底部锁轴旁的攻防数值应移入具体部位格子里 | 图4 `2243_4.jpg` | `godot/scenes/battle/slot_machine.gd` `_Strip._draw` (L611–L645) 底纹单薄；攻防绘在 `_draw_drum` (L563–L568) | **M2** |
| **5** | 手牌缺乏 3D 质感与厚重感，需要同样雾山五行风 + 立体质量 | 图5 `2244_5.jpg` | `godot/scenes/battle/hand_fan.gd` + `godot/shaders/card_foil_tilt.gdshader` (L1–L32) 无侧边厚度与静置浮雕层次，内层视差弱 | **M2** |
| **6** | 「破招·水」普通玩家看不懂，需解释具体含义并明确标出五行相生相克（点击/悬停弹窗） | 图6 `2244_6.jpg` | `godot/scenes/battle/battle_scene.gd` (L488) 只显示 `"破招 · " + weak_el`；`godot/core/clash.gd` 的 `_hint_for` (L139–L156) 与 `_warning` (L158–L198) 未在 UI 呈现 | **M1** |
| **7** | 转动刷新部位合成异兽时，不想要从异兽身上直接长出，要**从老虎机飞出**到异兽身上拼装合成 | 文字 `22:45` | `godot/presentation/fx/synth_choreographer.gd` (L35–L45) 仅从滚轴飞抽象 `spawn_star` 光点；`godot/scenes/battle/beast_rig.gd` 直接切图 | **M2** |
| **8** | 隐藏机制难懂（如转出「饕餮」不知怎么触发），缺乏局内提示与引导 | 文字 `22:46` | `godot/core/evaluator.gd` (`matches_recipe` L77–L98) 无UI“差一轴听牌”扫描，触发时无配方溯源副标题 | **M1** |
| **9** | 被某个 Boss（帝江）攻击后看不到老虎机里的部位，机制需清晰体现且不能是廉价黑块 | 文字 `22:47` | `godot/core/setup.gd` (L248) 偶数回合直接置 `blinded=true`；`godot/scenes/battle/slot_machine.gd` (L182) 传 `blind=1.0`；`godot/shaders/reel_cylinder.gdshader` (L56) 仅做暗灰噪点覆盖 | **M3** |
| **10** | 「拨云见日」只显示上下格攻防数值，需要小卡片窗口展示上一张/下一张牌的完整部位信息 | 图7 `2249_7.jpg` | `godot/scenes/battle/hand_fan.gd` `_show_nudge_popup` (L343–L368) 与 `_show_pick_popup` (L370–L398) 仅创建纯文本 `Button` | **M1** |
| **11** | **Boss 特殊机制开场动画与机台破坏演出**（如刑天跳上老虎机劈断首轴；其他 Boss 同样需有专属开场动画展示机制） | 补充需求 `23:03` | `godot/scenes/battle/boss_drama.gd` 仅有静态斜幅滑入且 **L94 存在 Bug**：读取 `"intro"`/`"phase2"`/`"open"`，而 `godot/data/enemies.json` 的 `bossVerses` 实际键名为 `"enter"`/`"shift"`/`"fall"`，导致**全部 7 位 Boss 开场诗句当前显示为空**！ | **M3** |

---

# 第二部分：总体视觉与组件架构原则

## 2.1 《雾山五行》水墨国漫 + 2.5D 立体化统一规范

所有新增或改造的界面、卡片、槽格、地标与特效均须遵守以下五条美术准则：
1. **重墨轮廓**：主外轮廓采用浓墨（`#141210` / `InkTheme.INK_CORE`）变量粗细描边；次级装饰用细墨线（`#4A3F32`）。
2. **三阶矿彩 + 宣纸底纹**：主底色使用温润宣纸米黄（`#F2E5C8` / `#F5EBD3`）叠加微颗粒噪点，点缀石青（水）、松烟碧（木）、赭石金（土/金）、朱砂（火/攻印 `#C93B2B`）、玉青（盾印 `#237767`）、玄紫（诡异/吞噬）。
3. **2.5D 实体厚度（Sprite Stacking 思想）**：卡片、兽骨玉简、地图节点底座、机械封印均应有 **3–4 层暗金/青铜侧厚边缘** + 随倾斜偏移的真实落地阴影 + 顶边压花高光。
4. **拒绝廉价覆盖**：禁止使用纯黑半透明矩形遮盖滚轴/界面；一切遮蔽/破损效果（断首、盲转、吞槽、逆序）均须通过**裂纹、断链、流动浓墨妖雾、篆印、金属火花**与空间动作来传达。
5. **字体与层次一致**：大标题与篆印用 `InkTheme.font_brush` / `brush`，正文与古风词条用 `serif`，数值与徽标用 `InkTheme.font_sans_bold()`，保持高对比度清晰可读。

## 2.2 共享组件抽取（最小必要复用，杜绝拷贝粘贴）

| 新增共享组件 | 文件路径 | 职责与复用范围 |
|---|---|---|
| `InkCardWidget` | `godot/scenes/ui/ink_card_widget.gd` | 2.5D 厚边水墨灵牌组件（支持 3–4 层青铜/金箔侧厚、三层内景视差、±12° 鼠标 Tilt、金属扫光、静态微浮雕、点击翻飞回调）。供**战后奖励「择一灵牌」、天工铸炉升级对比、山海鬼市商品**及可选 `hand_fan.gd` 渲染参数共用。 |
| `InkPartTile` | `godot/scenes/ui/ink_part_tile.gd` | 2.5D 青铜玉简兽骨块组件（展示部位原画、轴位印、五行/门类、稀有度/附魔角标、攻/盾徽标、特效摘要及“可破招/成真灵”高亮预测标签）。供**战后奖励「择一兽骨」、拨云见日/偷天换日小卡预览、古方真灵图谱**共用。 |
| `ClashTooltip` | `godot/scenes/battle/clash_tooltip.gd` | 战斗意图旗配套的「破招与五行相克交互浮窗」（3 条通俗规则说明 + 动态高亮的五边形金→木→土→水→火→金相克环 + 当前敌招/预警汇总）。 |
| `BossMechanicFx` | `godot/scenes/battle/boss_mechanic_fx.gd` | 集中编排 7 大 Boss 与 3 类机制精英的**开场机制展示动画 + 回合触发机台破坏/封阵演出**，避免将大量一次性演出代码堆入 `battle_scene.gd` 或 `event_director.gd`。 |

## 2.3 画质分级、简约模式与性能预算

| 档位 / 开关 | 手牌与卡片 3D 倾斜 | 滚轴盲转墨雾 | 部位飞出合成 | Boss 专属开场演出 |
|---|---|---|---|---|
| **高 / 中 (`HIGH` / `MEDIUM`)** | 完整 3–4 层厚边 + 视差扫光 + 动态阴影 | 多层 FBM 流动墨雾 + 古篆纹 + 朱砂印「蔽」+ 底部五行微光 | 完整 2.5D 部位缩影抛物弧线 + 飞白拖尾 + 嵌合弹跳 | 完整开场动作 + 2 帧黑白冲击帧 + 机台破坏特效（可点击跳过） |
| **低 (`LOW`)** | 2 层简厚边 + 简化扫光 | 简化 2 层墨雾 + 朱砂印「蔽」+ 微光 | 缩短弧线 + 少粒子 | 简化位移动作 + 机制铭牌 |
| **Off (`OFF`) / 简约 (`simple=true`)** | 保留清晰卡面与基础阴影，关闭高开销动态视差 | 清晰墨印「蔽」+ 说明条，不做重噪点 | 0.08s 疾速闪现/短飞入 | 跳过大动作，直接弹出简洁机制铭牌 |

---

# 第三部分：分阶段实施路线（M1 → M5 详细代码指导）

## M1：局内信息可读性与决策辅助重构（需求 #6、#8、#10）

### 目标
在不修改任何战斗规则与 RNG 的前提下，彻底解决“看不懂破招与五行相克”“看不懂真灵怎么触发”“拨云见日看不到上下格部位”三大决策盲区。

### M1.1 破招与五行相克交互浮窗（#6）

**涉及文件**：
- 新增：`godot/scenes/battle/clash_tooltip.gd`
- 修改：`godot/scenes/battle/battle_scene.gd`（L480–L515 及意图旗事件绑定）

**详细改动指导**：
1. **升级 `battle_scene.gd` 中的 `intent_panel` 显示与交互**：
   - 将原 L488 的单一文本 `intent_sub_lbl.text = "破招 · " + weak_el` 升级为结构化显示（从 `preview.get("clash", {})` 读取，若 `preview` 为空则调用 `ShanhaiClash.matchup(state)` 只读获取）：
     - `elem := str(cl.get("element", ShanhaiClash.element_at(state)))`（敌招五行）
     - `weak_el := str(cl.get("weakTo", DataDB.weakness.get(elem, "")))`（克制它的五行）
     - `adv_count := cl.get("advantage", []).size()`（当前已命中克制数）
     - `interrupted := bool(cl.get("interrupted", false))`
     - 显示格式：
       - `0` 克：`敌招·<敌行> ｜ 需<克行>破招 (0/2)`（暗红/象牙白）
       - `1` 克：`敌招·<敌行> ｜ <克行>克<敌行> ×1.4 (1/2)`（琥珀金）
       - `≥2` 克：`敌招·<敌行> ｜ 双克破招 · 打断反击!`（朱砂高亮）
   - 在意图旗右下角或末尾附一个紧凑的 `？` / 篆印提示角标，将 `intent_panel.mouse_filter` 设为 `Control.MOUSE_FILTER_STOP`，绑定 `mouse_entered` / `mouse_exited` 与 `gui_input`（支持鼠标悬停预览 + 点击锁定固定显示，移动端/触控友好）。
2. **新增 `godot/scenes/battle/clash_tooltip.gd`（`extends PanelContainer`, `class_name ClashTooltip`）**：
   - 布局尺寸约 `390 × 310` px，放在 `intent_panel` 下方或左侧安全区域（自动夹在 `1920 × 1080` 内，不遮挡敌兽与滚轴中心）。
   - 内部包含三个清晰分区：
     1. **当前破招判定区**（人话三行）：
        - 第 1 行：`本回合敌招为【<敌行>】，【<克行>】克【<敌行>】`（如 `水克火`）
        - 第 2 行：直接调用 `ShanhaiClash._hint_for(cl, pierce)` 或同构人话解释（`首/躯/尾 1处<克行> → 伤害×1.4；2处<克行> → 双克打断敌方反击`）
        - 第 3 行：若有特殊预警（调用 `ShanhaiClash._warning(state, cl, false)`）以朱砂色展示；若为护体状态明确写出 `护体：伤害 ×0.4，需用<克行>破除`。
     2. **五边形五行相克环图（`_CycleDiagram extends Control`, `_draw()` 绘制）**：
        - 五个顶点按 `金 → 木 → 土 → 水 → 火 → 金` 顺时针排列（取 `DataDB.conquers` 关系验证方向一致，另用虚线或角注简标 `相生：木→火→土→金→水`）；
        - 每个节点绘制圆形矿彩五行徽章（金/木/水/火/土单字）；
        - **高亮当前生效克制箭头**：从 `weak_el` 指向 `elem` 的实线箭头加粗并带琥珀/朱砂呼吸光，玩家一眼看懂“谁克谁”。
     3. **当前已命中提示**：列出首/躯/尾轴中哪些轴已满足 `weak_el` 或处于不利被克状态（`disadvantage`）。

### M1.2 「拨云见日」与「偷天换日」小卡片对比预览窗（#10）

**涉及文件**：
- 新增：`godot/scenes/ui/ink_part_tile.gd`
- 修改：`godot/scenes/battle/hand_fan.gd`（`_show_nudge_popup` L343–L368、`_show_pick_popup` L370–L398）

**详细改动指导**：
1. **新增共享组件 `InkPartTile`（`class_name InkPartTile`, `extends Control`）**：
   - 提供配置方法 `setup(part_id: String, opts: Dictionary = {})`：
     - `opts` 支持字段：
       - `axis`: `"head"|"body"|"tail"|"wing"|"aura"`（显示对应轴位印章）
       - `slot`: 当前槽位 Dictionary（读取 `permAttackBonus`/`permShieldBonus`/`enchants`/`tempDisabledTurns`）
       - `header_text`: 顶部标签（如 `"▲ 上 1 格"`、`"▼ 下 1 格"`）
       - `total_atk`, `total_shd`, `delta_atk`, `delta_shd`: 用于拨云见日/偷天换日预览时的总攻防与相对当前差值（如 `总攻 55 (+26)`）
       - `badges`: `Array[String]` 智能预测高亮徽章（如 `["成真灵·夫诸!", "触发双克破招!"]`）
       - `compact`: `bool`（`true` 时用于弹窗 `188 × 238`，`false` 时用于奖励页 `260 × 310`）
       - `interactive`: `bool`（悬停抬升放大 + ±6° 微倾视差）
   - 视觉结构（全部用 `_draw()` + `TextureRect` + `Label`，**不额外新建 `SubViewport`**）：
     - 3 层暗金/青铜侧厚投影底座（Sprite Stacking 侧厚效果）；
     - 宣纸底色 + 五行色系淡墨晕染角饰 + 稀有/蜕变金紫边框；
     - 部件高清原画 `DataDB.part_texture(part_id)`（居左或居中上方，附柔和落地影）；
     - 名称 + `五行 · 门类` + 稀有度/附魔角标；
     - 紧凑朱砂「攻」印 & 玉青「盾」印（带永久加成 `+N` 高亮）；
     - 一句话精简特效摘要（取自 `DataDB.parts[part_id].get("description", "")` 或 `effect` 文案，自动换行限 2 行省略）；
     - 若 `badges` 非空，顶部悬浮朱砂金边预测飘带。
   - 暴露 `signal pressed`。
2. **改造 `hand_fan.gd`**：
   - 在 `_show_nudge_popup(idx, reel_idx)` 中：
     - 预先计算当前基准 `cur_prev := ShanhaiResolution.preview(_state)`（`cur_atk`, `cur_shd`, `cur_interrupted`, `cur_recipe`）。
     - 对每个方向 `dir_v`（普通卡 `[-1, 1]`，`+` 升级卡 `[-2, -1, 1, 2]`）：
       - 计算目标槽位索引 `target_idx := posmod(cur_idx + dir_v, slots.size())`；
       - 调用现有 `proj := ShanhaiCombatReducer.project_card(_state, {"type": "card", "index": idx, "reel": reel_idx, "direction": dir_v})`；
       - **计算预测徽章**：对比 `proj["result"]` / 模拟后 `ShanhaiClash.matchup` 与当前状态：
         - 若拨后 `formation.kind == "spirit"` 且当前并非该真灵 → 添加 `"可成真灵·" + name`；
         - 若拨后 `formation.kind in ["pure", "cycle"]` 且当前不同 → 添加 `"可成" + name`；
         - 若拨后 `interrupted == true` 且当前为 `false` → 添加 `"触发双克破招!"`；
         - 若拨后 `advantage.size() > cur_adv` → 添加 `"命中相克 ×1.4"`。
       - 实例化 `InkPartTile`（`compact = true`），点击触发原 `card_play_requested.emit(idx, {"reel": reel_idx, "direction": dir_v}, o)`。
   - 在 `_show_pick_popup(idx, reel_idx)` 中：
     - 同样用 `InkPartTile`（`compact = true`，可放入最多 3–4 列的 `GridContainer`，槽位多时套 `ScrollContainer`），确保一眼看清每个可选兽骨的图像、五行、词条与总攻防变化。
   - **定位保护**：`_open_popup_at` 根据弹窗实际 `size` 限制在 `1920 × 1080` 可视区并尽量紧贴对应轴下方/上方，避免遮挡目标滚轴窗中线。

### M1.3 真灵/古方「听牌提示」与「触发溯源」（#8）

**涉及文件**：
- 修改：`godot/scenes/battle/battle_scene.gd`
- 修改：`godot/presentation/fx/synth_choreographer.gd`
- 修改：`godot/scenes/ui/codex_scene.gd`

**详细改动指导**：
1. **「差一轴成真灵」听牌检测（纯只读 helper 函数，置于 `battle_scene.gd` 或新建静态函数）**：
   - 遍历 `DataDB.recipes` 中所有真灵配方：
     - 读取 `req := recipe.get("requiredPartIds", {})`（对应 `head`/`body`/`tail` 三轴允许列表）；
     - 对比当前 `state["reels"][0..2]` 的有效部位（匹配规则严格对齐 `ShanhaiEvaluator.matches_recipe`：`accepted.has(pid) or accepted.has(parent_id)` 或 `tempWildThisTurn`）；
     - 若 **恰有 2 个轴已满足** 且 **缺失轴的 `slots` 列表中确实存在至少一个未禁用（`tempDisabledTurns == 0`）的目标部位**：
       - 记录 `{recipeId, name, missingAxis, missingPartNames}`。
   - **UI 呈现**：在造化轮顶栏 `marquee` 右侧（或下方悬浮细条）显示一条温和的青金脉冲提示：
     - 例如：`听牌：差【尾轴·鱼尾】成真灵「夫诸」`；若同时存在多个，显示优先级最高的一个并附 `(+N)`，点击直接打开古方图谱并高亮对应配方。
2. **真灵 / 古方触发溯源副标题**：
   - 在 `synth_choreographer.gd` 的 `summon(title, element, duration, spirit)`（及 `play_highlight` 调用处）新增可选参数 `trace_text: String = ""`；
   - `play_highlight` 组装溯源文字：
     - 真灵示例：`古方触发：四角灵鹿首 + 白马躯 + 鱼尾 → 夫诸`
     - 纯血/相生示例：`五行相生：金 → 水 → 木` 或 `纯血共振：三轴皆为走兽`
     - 若由百搭/嫁接辅助凑成，末尾附 `（百搭代位）`。
   - 在 `spawn_stamp_banner` 大印章下方同步渲染一条细长水墨衬底副标题标签，持续时间与大印章一致，让新玩家瞬间明白“为什么刚才转出了饕餮/夫诸”。
3. **图谱快查增强（`codex_scene.gd`）**：
   - 从战斗打开图谱时，传入当前已解锁滚轴拥有部件集合（通过可选 payload 字段，不改存档）；在「古方/真灵」标签页将**当前可凑成或差 1 轴的配方置顶**，并用朱砂/翡翠角标标出已拥有的部件。

### M1 验收标准
- 悬停/点击意图旗能弹出完整 `ClashTooltip`，五边形相克环能正确高亮当前 `weakTo → element` 连线；
- `拨云见日` 与 `偷天换日` 弹窗均显示完整 `InkPartTile`（有图、有名字、有五行、有词条、有总攻防差值、有预测徽章）；
- 当首/躯已凑齐 `fuzhu` 或 `taotie` 部件且尾轴池内有对应部件时，造化轮上方出现听牌提示；
- 触发真灵或古方时大印章下方有明确配方溯源副标题。

---

## M2：造化轮槽格精修、手牌 3D 质感与部位飞出合成演出（需求 #4、#5、#7）

### 目标
将青铜造化轮已具备的 2.5D 厚度感延伸至**滚轴内部槽格、手牌与部位合成过程**，做到“槽格精致、手牌厚重、飞出拼装爽感拉满”。

### M2.1 造化轮滚轴部位格重做 + 攻防数值内嵌（#4）

**涉及文件**：
- 修改：`godot/scenes/battle/slot_machine.gd`（`_Strip._draw` L611–L645、`_draw_drum` L540–L580）
- 微调：`godot/shaders/reel_cylinder.gdshader`（确保文字与攻防印边缘锐利度）

**详细改动指导**：
1. **重绘 `_Strip._draw` 每个部位槽格（高度 `PITCH = 110`，宽度 `w`）**：
   - 告别单调平涂 `#F5EBD3`：
     - 底面绘制暖宣纸渐变 + 四周暗金/青铜微凹内框（模拟镶嵌玉简/铜牌槽块）；
     - 左侧绘制五行色调柔墨圆晕 + 轻柔投影垫底 + 部位高清原画（`tex`）；
     - 四角点缀极细回纹/角饰线（按稀有度升级：`common` 古铜、`rare` 鎏金、`evolved` 翡翠玉边、附魔叠加朱金光边）；
     - 右下角**内嵌攻防徽标**：
       - 计算 `atk := int(p["baseAttack"]) + int(slot.get("permAttackBonus", 0))`、`shd := int(p["baseShield"]) + int(slot.get("permShieldBonus", 0))`；
       - 绘制两枚紧凑圆角印章（宽约 `46–56` px、高 `22` px）：
         - 朱砂印 `攻 XX`（有永久攻击加成时改描亮金边并加微光）；
         - 玉青印 `盾 XX`（有永久护盾加成时改描亮青边）。
       - 上下相邻预览格也会同时呈现各自的基础攻防，方便玩家预判拨轴收益。
     - 部位名称与 `五行 · 门类` + 特殊状态标签（断轴/百搭/封/附魔/稀有/蜕变）在右上方合理排布，避免与右下角攻防印重叠（必要时 5 轴窄槽下自动缩小字号 1–2pt）。
2. **精简 `_draw_drum` 底部区域**：
   - **移除**原本绘制在底部 `y=308` 处锁轴旁的 `攻 X   盾 Y` 文本（已内嵌至槽格）；
   - 将青铜锁魂按键居中放大微调（如 `112 × 42` px），强化“按压下沉 + 锁魂珠发光 + 轴位铭牌”机械感；
   - 旋转中或断轴时，窗口边缘保留清晰状态反馈，同时确保 3–5 轴布局与 `capture_shots.gd` 断言（`drum.rect.position.x > previous and drum.rect.end.x < 1605`）全通过。

### M2.2 手牌 2.5D/3D 厚重实体质感升级（#5）

**涉及文件**：
- 新增：`godot/scenes/ui/ink_card_widget.gd`
- 修改：`godot/shaders/card_foil_tilt.gdshader`
- 修改：`godot/scenes/battle/hand_fan.gd`
- 修改：`godot/data/depth_visuals.json`（新增 `card` 深度参数节）

**详细改动指导**：
1. **升级 `godot/shaders/card_foil_tilt.gdshader`**：
   - 新增 uniforms：
     ```glsl
     uniform float thickness = 5.0;              // 侧边实体厚度(px)
     uniform vec4 edge_color : source_color = vec4(0.46, 0.34, 0.18, 1.0); // 暗金/玉青/紫金侧厚
     uniform float parallax_depth = 0.028;       // 中层插画相对底纸视差幅度
     uniform float bevel_strength = 0.45;        // 边缘浮雕倒角高光
     uniform vec2 ambient_tilt = vec2(0.0, 0.0); // 待机极轻微呼吸倾斜
     ```
   - 在 `vertex()` 中合并 `total_tilt := tilt + ambient_tilt` 并适当放宽透视旋转幅度（水平 ±12° / 垂直 ±9° 内），同时保留原 `projection = vec3(UV * inv_z, inv_z)` 透视校正插值，避免贴图斜切扭曲。
   - 在 `fragment()` 中实现三层立体质感：
     1. **实体侧厚边缘**：根据 `total_tilt` 方向沿着透视边缘多采样 3 步挤压（或用侧边偏移叠加暗化 `edge_color`），让卡边在悬停/拖拽/扇形两侧呈现可见的古铜镶玉厚边；
     2. **内部景深视差**：底纸（`uv`）保持最深层，中间插画框区域按 `parallax_depth * total_tilt` 反向微移，外框压花与金箔倒角按正向微移，形成一眼可见的立体橱窗感；
     3. **高质感扫光与浮雕**：在原有 `foil` 扫光基础上叠加细腻的倒角高光（`bezel` 法线感）与柔和纸纤维微质感，待机时也有极低幅度的光影流动。
2. **改造 `hand_fan.gd`**：
   - 为每张卡增加待机微幅呼吸 `ambient_tilt`（按卡序号错开相位，幅度约 `±0.03`）；
   - 悬停/拖拽时根据鼠标相对卡中心位置实时驱动 `tilt` 平滑插值，并同步驱动 `_CardShadow` 投影反向偏移与模糊扩大（产生明显抬升离桌的 3D 空间感）；
   - 根据稀有度赋予不同 `edge_color`（普通古铜 `#7A603B`、稀有赤金 `#C88A28`、升级翠玉 `#2F8C70`、特殊玄紫 `#8E4D85`）；
   - 严格保持 `SubViewport` 为 `300 × 420`、不改变 `holder` 点击判定矩形与 12 张满手牌边界断言。
3. **抽取 `InkCardWidget`（`class_name InkCardWidget`, `extends Control`）**：
   - 供 M4（奖励页、铸炉、鬼市）直接使用相同 `FOIL` Shader + 厚边 + `_CardFace` 绘法，保证局外奖励灵牌与战斗手牌**完全同款 3D 质感**；
   - 支持 `setup(card_id: String, opts: Dictionary)`（含 `cost_override`, `interactive`, `badge_text`）、`signal card_pressed(card_id: String)` 和内置 `play_collect_fly(target_global_pos: Vector2)`（翻飞缩小飞入牌库/卡册水墨动画）。

### M2.3 「部位从造化轮飞出拼装异兽」空间演出（#7）

**涉及文件**：
- 修改：`godot/scenes/battle/slot_machine.gd`
- 修改：`godot/scenes/battle/beast_rig.gd`
- 修改：`godot/presentation/fx/synth_choreographer.gd`
- 修改：`godot/presentation/event_director.gd`
- 修改：`godot/scenes/battle/ink_vfx_canvas.gd`

**详细改动指导**：
1. **暴露精确世界坐标与单部位显隐/弹跳接口**：
   - `slot_machine.gd` 新增：`get_reel_window_center_world(reel_idx: int) -> Vector2`（返回该滚轴视口在 `CanvasItem` 世界空间的中心，考虑机身微偏转 `_projected`）。
   - `beast_rig.gd` 新增：
     - `_part_hide_mask: int = 0`（bit `0..4` 分别对应 `head/body/tail/wing/aura`）；
     - `_part_snap_t: Array[float] = [0,0,0,0,0]`（每部位独立的弹性嵌合计时器）；
     - `set_part_assembling(axis_idx: int, hidden: bool)`：飞行期间隐藏或淡化即将替换的目标新部位（防止“原地提前长出”）；
     - `snap_part_in(axis_idx: int)`：飞行缩影抵达瞬间解除隐藏，触发 `0.16s` 的弹簧放大回弹（`1.28 → 0.94 → 1.0`）并伴随局部金墨冲击火花；
     - `get_part_socket_world(axis_idx: int) -> Vector2`：返回 `head`/`body`/`tail`/`wing`/`aura` 对应关节的世界坐标（复用 `InkDepth.between`）。
2. **新增 `InkVfxCanvas.spawn_part_flight(...)`**：
   - 在 `ink_vfx_canvas.gd` 的 `EffectPlane.FRONT` 层创建一个轻量化飞行精灵节点：
     - 纹理：`DataDB.part_texture(part_id)`（外加简单重墨描边阴影衬底）；
     - 路径：二次贝塞尔抛物弧线（从滚轴中心向上拱起 110–170 px，飞向异兽对应部位挂点）；
     - 纵深缩放：起飞时 `scale = 0.52`（贴合滚轴格尺寸）→ 中途略放大至 `0.95`（近镜弧顶感）→ 落位前收缩匹配目标部位比例并带轻微旋转对齐；
     - 拖尾：沿途挂载一条轻量五行飞白残影弧带（`spawn_ribbon`）；
     - 到达回调：`on_arrive.call()` 触发 `beast.snap_part_in(axis_idx)` + `spawn_ink_splatter`（小型 8–10 粒金墨星）+ 轻微 `AudioDirector.play_sfx("assemble_snap", 1.0 + axis_idx * 0.06)`。
3. **编排接入 `event_director.gd`**：
   - 在 `spin` 事件执行前，快照记录各轴旧 `partId`；
   - 逐轴停稳（`drum_stopped` / `land`）时，仅对**发生变化的新部位**（或首回合初始出兽时的全部可见部位）调用：
     - `beast.set_part_assembling(axis_idx, true)`
     - `vfx.spawn_part_flight(part_id, reel_world, socket_world, element, flight_dur, on_arrive)`
   - **节奏控制**：
     - 普通模式（`1×`）：每轴飞行 `0.26s`，相邻轴错开 `0.07s`（总演出干脆利落，不拖沓）；
     - 加速 / `simple` 模式：`flight_dur = 0.08s` 或直接跳过飞行保留轻闪；
     - 在 `highlight` / `summon` 真灵大招开始前，等待飞行队列完成（或快速收束至目标位），确保“先全部飞入拼装完毕 → 再炸出真灵降临大阵”。
   - **注意**：绝不改变 `ShanhaiCombatReducer` 事件队列顺序，也绝不阻塞黄金回放。

### M2 验收标准
- 造化轮每格均可见精致玉简边框与内嵌右下角「攻」「盾」印章，底部仅留干净居中锁魂开关；
- 手牌静置即可看出 3–4 层立体厚边与微浮雕光泽，悬停/拖拽时有 ±12° 3D 倾斜、三层视差和投影偏移；
- 12 张满手牌不超桌界、不重叠，点击/拖拽/弹窗命中完全准确；
- 转轮停稳后，新部位清晰地从对应滚轴窗沿水墨弧线飞向异兽挂点并弹性嵌合上身。

---

## M3：Boss 专属开场动画、机台破坏演出与帝江水墨蔽轮（需求 #9、#11）

### 目标
彻底消除“Boss 机制突兀、玩家不知发生了什么”的痛点：修复 `BossDrama` 诗句缺失 Bug，为全部 7 位 Boss 与核心机制精英建立**专属开场机制展示动画 + 机台破坏/封阵演出**，并把帝江盲转重做为高品质《雾山五行》水墨封轮。

### M3.1 修复 `BossDrama` Bug 并升级机制铭牌（`godot/scenes/battle/boss_drama.gd`）

1. **修复 L94 诗句键名不匹配 Bug**：
   - 现状代码：`v_entry.get("phase2" if phase_two else "intro", v_entry.get("open", ""))`
   - `godot/data/enemies.json` 实际键名：`"enter"`、`"shift"`、`"fall"`。
   - 修改为：
     ```gdscript
     _verse_lbl.text = str(v_entry.get("shift" if phase_two else "enter", v_entry.get("phase2" if phase_two else "intro", v_entry.get("open", ""))))
     ```
2. **新增「机制铭牌」显示区**：
   - 在 `_slash_bar` 诗句下方新增一块朱砂/暗金描边机制条 `_rule_badge`（读取精简机制文案字典 `BOSS_RULE_TAGS`，≤26 字直击要害，例如：
     - `xingtian`: `"开局劈断首轴 2 回合 · 断首时躯轴攻防×2"`
     - `taotie`: `"连续 2 回合锁同槽将被吞噬 · 累计 250 伤夺回"`
     - `dijiang`: `"偶数回合墨雾遮轮 · 可听音辨五行微光"`
     - `qiongqi`: `"纯/真灵先叠 40% 盾 · 杂/诡承伤 ×1.8"`
     - `luwu`: `"每回合第 3 张牌起先叠盾 · 奉律可眩晕"`
     - `gonggong`: `"第 2 回合起逆序结算（象 → 首）"`
     - `zhuyin`: `"每次转动切换昼夜（昼×1.5无盾 / 夜×0.5双盾）"`
     - `chaos`: `"闭窍压古方 · 半血开镜映照造化"`
   - 同步在 `battle_scene.gd` 顶部敌方血条旁增加一个常驻紧凑按钮/徽标 `机制`，点击可随时展开完整说明浮窗（复看规则）。
3. **支持衔接 `BossMechanicFx`**：
   - `show_boss` 结束或被点击跳过后，触发 `finished` 信号（或 `await` 返回），立即衔接 M3.2 的开场机制动作。

### M3.2 帝江「混沌蔽目（盲转）」高品质水墨封轮（#9）

**涉及文件**：
- 修改：`godot/shaders/reel_cylinder.gdshader`（重做 `blind` 分支）
- 修改：`godot/scenes/battle/slot_machine.gd`（盲转状态覆盖层与规则条）
- 修改：`godot/scenes/battle/boss_mechanic_fx.gd`

**详细改动指导**：
1. **升级 `reel_cylinder.gdshader` 中 `if (blind > 0.01)` 分支**：
   - 移除原本单一死板的 `vec3(.026, .033, .044)` 纯暗灰块；
   - 新增 uniform `uniform vec3 blind_elem_hint = vec3(0.0);`（可传入该轴当前停位五行主色，实现极淡边缘微光提示，契合 `enemies.json` 描述“可听停轴之音、辨五行微光”）；
   - 使用 2 层不同速度反向漂移的简易 FBM/正弦流云噪声绘制**浓淡交替的流动水墨妖雾**，叠加一丝暗金残缺古篆裂纹光带；
   - 窗口底部和左右边缘透出微弱的 `blind_elem_hint` 呼吸色晕（约 12%–22% 强度），**既有压迫感又保留辨识线索，绝不廉价**。
2. **窗口中央朱砂封印 + 顶栏机制条（`slot_machine.gd`）**：
   - 当某轴 `r.get("blinded", false)` 为真时，在滚轴窗口前层（`_front`）叠加半透宣纸/朱砂篆印「**蔽**」与轻微飘动的墨丝边框（随 `_projected` 产生 2.5D 视差呼吸）；
   - 在造化轮上方悬挂一条醒目的窄横幅：`帝江 · 混沌蔽目：妖雾遮轮，出击后显形（可辨五行微光）`；
   - 解除盲转时（出击后 / 进入奇数回合），墨雾向右上方吹散消退并短暂闪回清晰卡面。

### M3.3 全 Boss & 机制精英专属开场与机台破坏演出（#11）

**涉及文件**：
- 新增：`godot/scenes/battle/boss_mechanic_fx.gd`
- 修改：`godot/scenes/battle/slot_machine.gd`（新增 `set_axis_damaged(axis_idx, damaged, animated)`、断链/裂纹/逆序箭头/昼夜太极印等机台挂载视觉）
- 修改：`godot/scenes/battle/enemy_rig.gd`（支持跳起脱离原位、纵深放大逼近造化轮再落回）
- 修改：`godot/scenes/battle/battle_scene.gd`（进场 `BossDrama` 后触发一次开场机制演出）
- 修改：`godot/presentation/event_director.gd`（在回合切换/触发断首/盲转/吞槽/逆序时调用对应演出）

**核心机制演出矩阵**：

| 敌人 ID | 开场动画（进场一次，可点击跳过） | 机台破坏 / 视觉状态表现 | 回合中触发 / 解除演出 |
|---|---|---|---|
| **刑天 `xingtian`**（重点标杆） | 1. 刑天从敌位纵身跃起，沿弧线放大扑向造化轮**首轴上方**（投影随高度扩散下压）<br>2. 举干戚巨斧蓄力 0.16s 后狠狠劈下<br>3. 接触瞬间触发 **2 帧《雾山五行》黑白水墨冲击帧** + 金属碎屑火花 + 强震屏 + `impact_heavy` 音效<br>4. 首轴滚轴短暂歪斜卡顿，刑天借力翻回敌位<br>5. 弹出朱砂印「断首 · 首轴停算（躯轴攻防×2）」 | 首轴窗覆盖**立体斜裂斧痕 + 交叉暗铜断链 + 灰暗烟雾**（`SpriteStack` 风格厚度裂缘）；躯轴边框亮起琥珀双倍脉冲角标 `×2` | 第 4/8 回合再触发断首时重放疾速劈斩；使用修复牌或 2 回合结束时播放**断链崩断 + 金光重铸**恢复动画 |
| **帝江 `dijiang`** | 帝江振翅升空，甩出浓墨妖云横扫造化轮 3–5 轴窗，完成一次“蔽目示威”后显现清晰（若首回合为偶数盲转回合则保持封轮） | M3.2 流动水墨妖雾 + 篆印「蔽」+ 底部五行微光 + 顶栏说明条 | 偶数回合入盲转重放泼墨横扫；奇数回合/出击后墨雾散去 |
| **饕餮 `taotie`** | 巨兽扑前张口产生吸力墨涡，造化轮锁魂钉剧烈震颤并发出警示红光，亮出“连锁两回吞槽”规则条 | 锁轴警示红圈（若某槽已连锁 1 回合，锁魂钉闪烁「再锁被吞」）；被吞槽位盖紫黑噬齿印 | 触发 `吞槽` 时拉出魂流从目标槽飞入巨口；累计 250 伤触发 `归还` 时吐回槽位并爆裂解封 |
| **穷奇 `qiongqi`** | 俯冲划过战场中央劈开黑白双色善恶墨印，顶部挂载双态徽章 | 常驻简洁徽章：`善(纯/真灵)→敌盾+40%` / `恶(杂/诡)→承伤×1.8` | 每回合预测时根据当前阵容高亮正在生效的一侧 |
| **陆吾 `luwu`** | 九尾拂动落下金色天律符诏悬于造化轮上方，展开本回合律令进度 | 悬浮小进度条（`护盾 X/60` 或 `五行相生 X/3`） | 达成律令时符诏碎裂飞金，敌方陷入眩晕动画 |
| **共工 `gonggong`** | 怒触虚空掀起蓝黑巨浪倒灌造化轮，轴间金色流向箭头由 `→` 震碎翻转为 `←` | 造化轮槽间常驻流动水浪方向箭头（逆序期右→左） | 第 2 回合起正式切换逆序时弹出大印「逆序结算（象→首）」 |
| **烛阴 `zhuyin`** | 巨目一闭一睁劈开暖金白昼与玄青寒夜双色天幕 | 造化轮右侧挂接**立体日月太极印**，实时标注 `昼 ×1.5 无盾` / `夜 ×0.5 双盾` | 每次转动触发 0.25s 太极翻转光效与舞台光色平滑切换 |
| **混沌 `chaos`** | 墨涡凝聚成古铜浑沌镜悬于中景，映射虚影造化轮并闪现阶段印记 | 阶段徽章：`闭窍` / `开镜` / `双镜` + 已记录古方小签 | 半血转阶段重放碎镜重凝动画 |
| **青丘妖狐 `fox`** | 妖狐轻跃抛出粉墨魅惑丝线缠向本回合目标轴 | 被锁定目标轴边框缠绕半透粉墨绸带 + 小签「锁此轴免魅惑」 | 若玩家未锁轴，回合结算妖狐拉丝拨动滚轴 |
| **蛊雕 `gudiao`/`gudiaoElite` & 蜚 `fei`** | 俯冲唳鸣/赤瘴弥漫，提前预示腐骨污染目标轴 | 偶数回合预警微光 | 触发腐骨时抛射紫黑腐骨球砸入躯轴并闪红提示 `双土/克制可阻` |

**重要防卡死与跳过保证**：
- `BossMechanicFx.play_intro(enemy_id, state)` 内部使用独立 `_skipped: bool` 标记；监听点击/空格/ESC 可立即快进至最终静态破坏状态（例如刑天直接落位并激活首轴斧痕断链），**绝不卡死输入或漏掉状态标记**。
- `simple=true` 或非首次挑战时可走疾速版（≤0.6s），玩家可在设置或点击时跳过。

### M3 验收标准
- 全部 7 位 Boss 在 `BossDrama` 中诗句**均非空且与 `enemies.json` 一致**，下方正确显示精简机制铭牌；
- 刑天战第 1 回合开场能完整看到“跃上造化轮 → 干戚劈砍 → 黑白冲击帧 → 首轴裂纹断链 → 躯轴×2 角标”；
- 帝江偶数回合盲转呈流动水墨妖雾 + 朱砂「蔽」印 + 五行微光 + 清晰顶栏说明条，无廉价黑块；
- 全部开场演出点击可瞬间跳过且不残留节点或锁定操作。

---

## M4：局外旅途、奖励、歇息与地标全面雾山五行 2.5D 立体化（需求 #1、#2、#3）

### 目标
彻底消灭局外界面的“纯文字按钮 / 大片空纸”，让**大捷赐礼、山海行旅图、松崖歇息、天工铸炉、造物坛、山海鬼市、山海奇遇**与战斗画面达到统一的高品质水墨国漫 + 2.5D 立体水准。

### M4.1 局外地标美术资源规范（`godot/assets/depth/journey/`）

**复用与新增策略**：
- **100% 复用现有原画**：
  - 行旅图战斗/精英/Boss 节点 → `godot/assets/art/foes/<assetKey>.webp`（23 种完整敌兽原画）；
  - 大捷赐礼/铸炉/鬼市灵牌 → `InkCardWidget`（复用 `assets/cards/` 图标与 `card_foil_tilt.gdshader`）；
  - 大捷赐礼兽骨 → `InkPartTile`（复用 `assets/art/*.webp` 95 套部位原画）。
- **新增 5 套非战斗地标水墨 2.5D 分层插画**（放入 `godot/assets/depth/journey/`，每套含远景/主体 2–3 层透明 PNG，推荐 `512 × 512` 立牌图 + `1280 × 460` 场景横幅）：
  1. `rest_pine/`：**松崖歇息** — 悬崖孤松、青石蒲团、袅袅铜香炉、云海远山
  2. `event_shrine/`：**山海奇遇** — 雾中古巫星宿铜符石坛、琥珀灵酿酒盏
  3. `forge_furnace/`：**天工铸炉** — 烈焰青铜八卦丹炉、铸铁神砧、飞溅金火星
  4. `altar_constellation/`：**造物坛** — 悬浮五轴青铜星宿祭坛、流转金符
  5. `market_ghost/`：**山海鬼市** — 幽谷悬崖青灯市坊、古木药架、翡翠灵芝
- **生产方式与回退**：可用 AI 图像生成（如 `image-generator` / Nano Banana，统一《雾山五行》重墨国漫矿彩风格提示词）或离线构建脚本 `scripts/build-godot-journey-art.mjs`（校验透明度、边缘清洁、尺寸与 `.import` 配置）产出；**缺失某张图时必须优雅降级至精致程序化水墨剪影画框，不得报空纹理错误或崩场景**。

### M4.2 战后奖励「大捷赐礼」重制（`journey_scene.gd` `_render_reward`）（#1）

1. **「择一灵牌入册」行**：
   - 替换纯文本绿色 `Button`，改为居中排列的 3 张 **`InkCardWidget`**（尺寸约 `210 × 294` px，含完整卡面插画、灵气玉印、3–4 层厚边、鼠标 ±12° 3D 倾斜、扫光与抬升阴影）；
   - 点击选中某张卡后，播放 `play_collect_fly()`（翻飞缩小飞向顶部/右侧牌库方向），并在该区展示雅致的**朱砂印「已入册 · <牌名>」**预览状态，不再突兀消失留白。
2. **「择一兽骨镌入转轮」行**：
   - 替换纯文本黄色 `Button`，改为居中排列的 3 枚 **`InkPartTile`**（尺寸约 `280 × 210` 或 `260 × 280` px，完整展示高清兽骨部位原画、轴位印章 `首/躯/尾/翼/象`、五行与门类、攻/盾印章、稀有度金紫框、完整特效描述与 3 层青铜底座厚度）；
   - 点击后播放短暂飞入造化轮印记的光效，并盖上**朱砂印「已镌刻 · <部位名>」**。
3. **布局平衡**：底部「收讫 · 继续行旅」按钮使用立体青铜朱砂大印风格，同时展示本次获得的贝币与遗物（若有遗物则渲染遗物图标与简介，而非默默塞入数组）。

### M4.3 「山海行旅图」2.5D 立体卷轴地图（`journey_scene.gd` `_render_map`）（#2）

1. **多层视差卷轴背景**：
   - 将原单张平铺 `mountains.png` 升级为 2–3 层景深山水（复用现有 `godot/assets/depth/stage/` 分层或原图叠加动态墨雾层），随鼠标位置产生轻柔 ±14 px 视差偏移。
2. **节点全面立体立牌化（替换纯文字八角 `Button`）**：
   - **底座**：所有节点拥有统一的 **2.5D 青铜/石刻厚底座 + 柔和投影**；已通关节点降饱和并加盖立体朱砂小印「已过」；当前可进入节点 (`reachable`) 呼吸浮起 6 px 并环绕旋转的青铜八卦齿轮环。
   - **战斗 / 精英 / 卷主 Boss 节点**：
     - 读取 `enemy_id := str(nd.get("enemyId", "xingxing"))` → 加载 `DataDB.enemy_texture(enemy_id)`（高清完整原画，例如 `cangfeng`、`dijiang`、`zheng`、`taotie`）；
     - 精英节点加暗紫/赤金重墨光晕框，放大 `1.15×`；
     - **卷主 Boss 节点**放大 `1.35×`，配暗金旋转阵盘 + 浓墨烈焰轮廓，成为卷轴右端极具压迫感的视觉终点！
   - **非战斗节点（`event` / `forge` / `altar` / `market` / `rest`）**：
     - 加载 `godot/assets/depth/journey/<kind>/icon.png` 对应的 2.5D 微缩地标立牌（缺图时使用精致水墨符印回退）。
   - **悬停情报浮窗**：鼠标移到任意节点上，弹出精致小卡片预览：节点名称、敌人立绘与简介/核心机制标签（或地标功能说明、当前血量可恢复预估）。
   - **路径连线**：毛笔飞白质感曲线，已走过路径染朱金实线，未走路径为淡墨虚线，并有微小金光灵点沿当前待行路段流动。

### M4.4 「松崖歇息」及同类节点场景与血量推演重制（`journey_scene.gd`）（#3）

1. **「松崖歇息」`_render_rest`**：
   - 面板尺寸扩展至 `1240 × 700`；
   - **上半部（约 `1140 × 340`）**：置入 **2.5D 多层景深意境画框**「孤崖苍松吐纳图」（远山云海层 + 悬崖古松香炉层 + 程序化飘落松针、升腾青烟与青绿吐纳灵气粒子），随鼠标产生微视差；
   - **下半部：清晰具体的血量推演面板**：
     - 计算逻辑严格对齐既有规则：`cur_hp := int(journey["battle"]["hp"])`, `max_hp := int(journey["battle"]["maxHp"])`, `raw_gain := int(ceil(float(max_hp) * 0.4))`, `after_hp := mini(max_hp, cur_hp + raw_gain)`, `actual_gain := after_hp - cur_hp`；
     - 直观三栏数值卡（大字清晰）：
       - `当前气血`：**`36 / 95`**
       - `吐纳恢复`：**`+38`**（副标：`最大气血 40%`，满血溢出会如实显示实际恢复值）
       - `恢复后`：**`74 / 95`**
     - **双色预览血条**：左侧暗红实条代表当前血量，紧接一段柔和闪烁的翡翠青绿段代表即将恢复的 `+38`；
     - **操作反馈**：点击「吐纳调息」后，禁用按钮并播放 `0.45s` 青绿灵气汇聚 + 血条平滑增长到 `74/95` 的动画，随后平滑进入地图下一站。
2. **顺带统一其余四个非战斗节点页**：
   - `_render_forge`（天工铸炉）：上方置炉景画框，下方选择卡牌时用 **`InkCardWidget` 展示「原卡 → +强化卡」左右 3D 对比**，不再只显示文字 `→ +`；
   - `_render_market`（山海鬼市）：上方置鬼市青灯景框；商品 `山精灵芝` 配水墨插画 + 具体恢复量（如 `36/95 → 66/95`）；`秘传残卷` 直接渲染 **`InkCardWidget("triple")`**；
   - `_render_event`（山海奇遇）：置入古巫星宿铜符与琥珀灵酿插画框，两个选项旁清晰标出收益/代价对比（如 `当前血量 36 → 30` / `上限 95→105，血量 36→51`）；
   - `_render_altar`（造物坛）：置入五轴星宿祭坛画框，祈灵疗愈选项同样标明 `cur → after`。

### M4 验收标准
- 大捷赐礼界面 100% 无纯文字方框，灵牌与兽骨均具有清晰原画、雾山五行风格与 2.5D 立体质感；
- 山海行旅图可直接辨识每个战斗节点的异兽/Boss 形象和每个非战斗地标；
- 松崖歇息有明确场景画框、双色预览血条，并准确显示 `当前 / 恢复 / 恢复后` 三项数值；
- 铸炉/鬼市/奇遇/造物坛风格全部统一，且无任何资源加载报错。

---

## M5：自动化测试、Vulkan GPU 视觉验收与 v2.2.0 打包发布

### 目标
确保所有新增 UI、组件、演出与资源零回归、零报错、真实 Forward+ GPU 画面达标，并完成 Windows x64 Release `v2.2.0` 导出。

### 实施步骤
1. **扩展 `godot/tests/depth_checks.gd`**，新增断言组：
   - `BossDrama` 诗句非空断言：遍历 `DataDB.enemies` 中全部 7 位 Boss，验证 `enter` 与 `shift` 诗句均非空且与 `enemies.json` 一致；
   - `ClashTooltip` 只读判定断言：验证 0 克 / 1 克 / 2 克与 `disadvantage` 状态下文案与高亮连线正确，且不改动 `state`；
   - `InkPartTile` & 拨云见日预测断言：验证 `nudge` 与 `pick` 弹窗均生成了正确数量的 `InkPartTile`，且 `target_idx`、攻防差值及真灵/破招预测徽章准确；
   - 真灵听牌检测断言：构造首/躯已齐 `fuzhu` 或 `taotie` 的测试局面，验证听牌提示精准触发，而尾轴池内无对应部位时不误报；
   - `BossMechanicFx` 全 Boss 烟雾测试：依次触发全部 7 位 Boss + 帝江/妖狐/蛊雕开场演出（含立即跳过），验证无报错、无节点泄漏、状态正确恢复；
   - `journey_scene.gd` 回归断言：构造 `hp=36, maxHp=95` 的歇息状态验证显示 `36 / 95`、`+38`、`74 / 95`；验证奖励页生成 3 张 `InkCardWidget` 与 3 枚 `InkPartTile`；验证行旅图节点包含敌兽贴图且不缺失资源。
2. **扩展 `godot/tests/capture_shots.gd`**，新增 v2.2 专项截图场景（建议编号 `47`–`56`）：
   - `47_v22_reward_3d.png`（大捷赐礼：3D 厚边灵牌 + 青铜玉简兽骨）
   - `48_v22_journey_map.png`（立体山海行旅图：怪/Boss 立牌 + 地标）
   - `49_v22_rest_pine.png`（松崖歇息：景深画框 + 双色血量推演条）
   - `50_v22_clash_tooltip.png`（破招与五行相克环浮窗展开）
   - `51_v22_nudge_cards.png`（拨云见日迷你小卡片对比预览窗）
   - `52_v22_card_3d_tilt.png`（手牌悬停 3D 厚边 + 三层视差特写）
   - `53_v22_reel_embedded_stats.png`（造化轮滚轴格精修 + 内嵌攻防徽标）
   - `54_v22_part_flight_synth.png`（停轮后部位从造化轮飞出拼装异兽瞬间）
   - `55_v22_dijiang_blind_ink.png`（帝江水墨妖雾蔽轮 + 朱砂「蔽」印 + 五行微光）
   - `56_v22_xingtian_sever_intro.png`（刑天跳上造化轮劈断首轴 + 斧痕断链）
3. **执行完整验证矩阵**：
   ```sh
   G=/Users/a1234/homebrew/bin/godot
   # 1. 离线资源与 625 组接缝检查
   node scripts/build-godot-bronze.mjs --check
   node scripts/build-godot-layers.mjs --check
   node scripts/check-godot-depth.mjs
   # 2. 重新导入与核心黄金回放（零篡改）
   "$G" --headless --path godot --import
   "$G" --headless --path godot res://tests/run_golden.tscn -- --no-save
   "$G" --headless --path godot res://tests/depth_checks.tscn -- --no-save
   # 3. 本机 Vulkan Forward+ 实机 1920x1080 截图抓取与逐张目视核查
   "$G" --path godot --rendering-method forward_plus --resolution 1920x1080 \
     res://tests/capture_shots.tscn -- --suite=all --depth-quality=high --no-save \
     --out=/tmp/shanhai-v22-gpu
   # 4. 导出 Windows x64 Release（不覆盖 builds/）
   "$G" --headless --path godot --export-release "Windows Desktop" \
     .test/godot-v2.2-final/windows/山海造化轮.exe
   ```
4. **目视检查确认**：确认 `47`–`56` 十张新图无重叠、无文字截断、无纯黑廉价遮罩、水墨风格与青铜 3D 质感高度统一，再由用户决定是否打 tag `v2.2.0` 推送 GitHub Release。

---

# 第四部分：文件改动总清单

### 新增文件

| 文件路径 | 职责 | 所属阶段 |
|---|---|---|
| `godot/scenes/battle/clash_tooltip.gd` | 破招说明与五行相克五边形交互浮窗 | M1 |
| `godot/scenes/ui/ink_part_tile.gd` | 可复用 2.5D 青铜玉简兽骨块组件 | M1 / M4 |
| `godot/scenes/ui/ink_card_widget.gd` | 可复用 2.5D 厚边水墨灵牌组件 | M2 / M4 |
| `godot/scenes/battle/boss_mechanic_fx.gd` | 全 Boss / 精英专属开场与机台破坏演出编排 | M3 |
| `godot/assets/depth/journey/` | 5 套非战斗地标水墨分层插画与图标（`rest_pine` / `event_shrine` / `forge_furnace` / `altar_constellation` / `market_ghost`） | M4 |
| `scripts/build-godot-journey-art.mjs` | 局外地标美术资产尺寸/透明度/导入完整性检查脚本 | M4 |

### 修改的已有文件

| 文件路径 | 核心修改内容 | 所属阶段 |
|---|---|---|
| `godot/scenes/battle/battle_scene.gd` | 意图旗结构化显示 + 绑定 `ClashTooltip`、听牌提示条、常驻 Boss 机制徽标、接入 `BossMechanicFx` 开场 | M1 / M3 |
| `godot/scenes/battle/hand_fan.gd` | `nudge`/`pick` 改用 `InkPartTile` 小卡预览与预测徽章；手牌待机微倾/动态阴影/3D Tilt/稀有度厚边色 | M1 / M2 |
| `godot/presentation/fx/synth_choreographer.gd` | 真灵/古方触发溯源副标题、衔接部件飞出合成时序 | M1 / M2 |
| `godot/scenes/ui/codex_scene.gd` | 战斗打开图谱时置顶并高亮当前可凑成/差 1 轴配方 | M1 |
| `godot/scenes/battle/slot_machine.gd` | `_Strip._draw` 重做 + 攻防徽标内嵌、底部精简、暴露窗口世界坐标、刑天裂纹断链/帝江篆印/逆序箭头/昼夜太极印 | M2 / M3 |
| `godot/shaders/card_foil_tilt.gdshader` | 实体卡厚侧边、三层景深视差、浮雕倒角高光、`ambient_tilt` | M2 |
| `godot/shaders/reel_cylinder.gdshader` | 帝江 `blind` 升级为多层流动水墨妖雾 + 古篆纹 + 五行边缘微光 | M3 |
| `godot/scenes/battle/beast_rig.gd` | 单部位 `set_part_assembling` / `snap_part_in` 弹性嵌合与挂点坐标 | M2 |
| `godot/scenes/battle/enemy_rig.gd` | 支持 Boss 跃起扑向造化轮的纵深缩放与落回动作 | M3 |
| `godot/scenes/battle/ink_vfx_canvas.gd` | 新增 `spawn_part_flight` 部位飞出抛物弧线缩影 + 飞白拖尾 | M2 |
| `godot/presentation/event_director.gd` | 记录旧部位触发停轮飞出合成；触发 Boss 机制施法/解除动画 | M2 / M3 |
| `godot/scenes/battle/boss_drama.gd` | 修复 `bossVerses` 键名 Bug（`enter`/`shift`/`fall`），增加机制铭牌与跳过回调 | M3 |
| `godot/scenes/journey/journey_scene.gd` | 全面升级 `_render_reward`、`_render_map`、`_render_rest`、`_render_forge`、`_render_market`、`_render_event`、`_render_altar` | M4 |
| `godot/data/depth_visuals.json` | 增加 `card` 厚度/视差参数与 `bossIntro` 时长配置 | M2 / M3 |
| `godot/tests/depth_checks.gd` | 新增 v2.2 全套自动化断言 | M5 |
| `godot/tests/capture_shots.gd` | 新增 `47`–`56` 十张 v2.2 实机验收场景 | M5 |

### 严格锁定（禁止修改）
- `godot/core/` 下全部 10 个核心战斗文件
- `godot/tests/golden_replays.json`、`godot/tests/run_golden.gd`
- `godot/assets/art/` 与 `godot/assets/cards/` 全部原始原画

---

# 第五部分：可直接交付给 Codex CLI 的执行总指令

```text
你是《山海造化轮》Godot 4.8 项目的技术美术、主程与 UI/UX 工程师。

请严格按照以下任务书实施 v2.2 优化：
docs/v2.0重制/Godot-v2.2玩法体验与视觉立体化工程任务书.md

工程目录：/Users/a1234/project/game_dev/shanhaijing/godot/
Godot 命令：/Users/a1234/homebrew/bin/godot

一、实施顺序
按 M1 → M2 → M3 → M4 → M5 逐里程碑推进：
- M1：ClashTooltip（破招+五行相克环）、InkPartTile（拨云见日/偷天换日小卡预览+智能预测）、真灵听牌提示与触发溯源、图谱置顶。
- M2：造化轮槽格精修+攻防徽标内嵌、InkCardWidget+card_foil_tilt 3D 厚边三层视差手牌、部位从造化轮飞出拼装异兽演出。
- M3：修复 BossDrama 诗句键名 Bug（enter/shift/fall）并加机制铭牌、帝江流动水墨妖雾蔽轮（绝不廉价黑块）、BossMechanicFx（重点打磨刑天跃上造化轮干戚劈断首轴 + 其余 6 大 Boss/精英专属开场与机台状态表现）。
- M4：journey_scene.gd 大捷赐礼（3D 灵牌+玉简兽骨）、山海行旅图（23 敌兽/Boss 原画立牌+5 地标微缩立牌）、松崖歇息（景深画框+当前/恢复/恢复后数值与双色预览血条）及铸炉/鬼市/奇遇/造物坛统一升级。
- M5：扩展 depth_checks.gd 与 capture_shots.gd（47–56 新场景），执行全量离线校验、黄金回放、depth_checks、Vulkan Forward+ 1920×1080 实机截图及 Windows x64 Release 导出。

二、工程硬约束
1. 绝对禁止修改 10 个核心战斗逻辑文件（combat_reducer.gd / resolution.gd / evaluator.gd / rng.gd / controls.gd / bosses.gd / clash.gd / mechanics.gd / journey.gd / setup.gd）与 golden_replays.json。
2. 绝对不覆盖 godot/assets/art/ 与 godot/assets/cards/ 原始原画。
3. 所有新增美术资产放入 godot/assets/depth/journey/ 或 godot/assets/depth/boss_fx/，缺失时必须优雅降级。
4. 保留 InkDepth 画质分级、功能位开关、simple 简约模式与点击加速兼容；全部 Boss 开场动画必须支持点击跳过。
5. 保持 12 张满手牌边界与 3–5 轴滚轴无重叠断言、300×420 手牌 SubViewport 断言通过。
6. 每次运行 Godot 测试隔离 HOME/缓存与存档，传 --no-save。不要执行 git commit 或 push，不要覆盖 builds/。

三、交付物
- 完整源码与资源改动清单；
- 本轮全部实测命令与结果（run_golden.tscn / depth_checks.tscn / Vulkan GPU capture_shots.tscn 48+10 场景）；
- 确认 10 个核心战斗文件 SHA-256 零变动；
- 诚实列出任何未完成或待人工确认的视觉细节。
```

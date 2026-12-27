# 《山海造化轮》Godot v2.3 实机反馈优化与 F12 调试面板工程任务书

**文档版本：V2.3**  
**基线版本：`codex/v2.0.0` / tag `v2.2.0`（commit `a91b5a1`）**  
**目标引擎：Godot 4.8（Forward+ · 1920 × 1080 · HDR 2D · MSAA 2D 2×）**  
**工程目录：`/Users/a1234/project/game_dev/shanhaijing/godot/`**  
**需求来源：2026-12-27 玩家 Windows x64 实机试玩反馈（5 条聊天记录 + 4 张截图 + 全局 F12 调试面板需求）**  
**交付目标：可直接交付 Codex CLI 分 V1 → V2 两个里程碑执行、验收并发布 `v2.3.0` 的完整工程规范**

---

## 0. 文档说明与工程红线

本次 v2.3 任务书聚焦于解决玩家在 v2.2.0 实机试玩中发现的 **2 个真实功能 Bug、4 项关键体验升级、1 套全局 F12 调试面板**：

1. **真 Bug ①**：战役模式 **第 4 轴（翼轴）与第 5 轴（象轴）永久无法解锁**，玩家打到卷 3 相柳仍只有 3 轴。
2. **真 Bug ②**：**Boss 开场跃击动画会被误吞且被老虎机遮挡**（点击跳过 `BossDrama` 或开加速时直接把 `boss_fx.play_intro` 吞成 `instant=true`，且 `EnemyRig` 在 `stage_world` layer 0，下跳到 `ui_layer` layer 10 的 `SlotMachine` 时会被机台遮挡）。
3. **体验升级 ①**：「古方 · 十大真灵」弹窗从纯文字升级为**真灵原画 + 部件原画公式卡**。
4. **体验升级 ②**：造化轮滚轴槽格内直接显示**部件额外特殊属性**（如凤凰真羽「回6气运」、白狐首「抽1牌」），并支持悬停弹出完整 `InkPartTile` 详情。
5. **体验升级 ③**：造化轮顶栏**听牌提示**升级为显眼的 **2.5D 朱金带图视觉卡**（所缺部位原画 + `→` + 目标真灵原画）。
6. **体验升级 ④**：局外全部界面顶栏的 `牌库 · N` 改为**可点击**（弹出 3D 灵牌网格），并在其旁新增 **`兽骨 · N`** 按钮（按轴展示当前全部已装部位原画与词条 + 真灵可凑速览）。
7. **调试工具**：全局 **`F12` 实时调试面板**（`godot/scenes/ui/debug_panel.gd`），支持实时修改攻击力、生命值、护盾、倍率、灵气/余转/锁魂钉/贝币、敌方血盾与秒杀、一键开 4/5 轴、一键凑齐任意十大真灵、一键跳卷 1–4、下拉任选 23 名敌人直接开战并完整播放开场跳轮演出。

### 必须严守的工程红线（Zero Regression）

1. **绝对禁止修改 10 个核心战斗逻辑文件**：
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
   4/5 轴扩轴修复与旧存档兼容统一在 `godot/scenes/journey/journey_scene.gd` 表现/旅途流转层实现；F12 调试面板统一在 `godot/scenes/ui/debug_panel.gd` 实现，不改任何 core 文件。
2. **禁止修改或重新生成** `godot/tests/golden_replays.json` 与 `godot/tests/run_golden.gd`。
3. **禁止覆盖或删除** `godot/assets/art/` 与 `godot/assets/cards/` 原始原画。
4. **保持既有布局断言与点击热区**：12 张满手牌必须在 `145 < x < 1646, 784 < y < 1080` 内；3–5 轴滚轴不重叠且 `vp.size.y == 1100`；手牌 `SubViewport` 保持 `300 × 420`。
5. **保持 `InkDepth` 画质分级、`simple` 简约模式、加速与 `--no-save` 测试隔离兼容**：`DebugPanel` 在自动化测试时默认隐藏且不拦截输入。
6. **前景代理必须干净回收**：`BossMechanicFx` 在 `ui_layer` 绘制前景跃击 Boss 时，无论正常播完还是中途跳过（`skip()` / `_finish()`），必须恢复后景 `EnemyRig.visible = true` 且零节点泄漏。
7. **不执行 `git commit` / `git push`，不覆盖 `builds/`**；运行时隔离 `HOME` / `CFFIXED_USER_HOME` / `XDG_*` 与存档目录。

---

# 第一部分：7 项需求与源码根因精确映射

| # | 反馈来源（2026-12-27） | 玩家反馈 / 截图 | 已核实源码根因 | 归属里程碑 |
|---:|---|---|---|---|
| **1** | 图1 `0100_1.jpg` | 「古方 · 十大真灵」全是文字，希望把牌/部位样式也加进去 | `godot/scenes/battle/battle_scene.gd` `_open_recipe_guide()` (L786–L814) 与 `godot/scenes/ui/codex_scene.gd` (`recipe_line`) 仅生成文字 `Label` | **V1** |
| **2** | 图2 `0103_2.jpg` | 像凤凰真羽「回复 6 点气运」这类额外特殊属性，希望在转轮里也能显示出来 | `godot/scenes/battle/slot_machine.gd` `_Strip._draw()` (L1002–L1026) 只调用 `InkPartTile.marks(p, slot, reel)`（稀有/蜕变/断轴/百搭/附魔），完全没有展示 `p.description` / `p.effects` / `p.addMult` | **V1** |
| **3** | 图3 `0105_3.jpg` | 听牌提示做得挺好但不够显眼，希望看到具体是哪一张牌（带图像） | `godot/scenes/battle/battle_scene.gd` `recipe_hint` (L372–L377) 是一个纯文本暗绿 `Button`：`听牌: 差【躯轴·白马躯】成真灵「夫诸」(+1)`，无缩略图、对比度低 | **V1** |
| **4** | 文字 `01:24` | 打到相柳了还没开出第 4 轴，第几关才能开？ | **真 Bug**：`godot/core/setup.gd` `initial_reels()` (L32–L44) 只创建 3 轴且全部 `unlocked: true`；`godot/scenes/journey/journey_scene.gd` `_render_altar()` (L598–L616) 过滤 `not r.unlocked` 恒为空，且 `_finish_step()` 过卷 1 / 卷 2 Boss 后从未追加 `wing` / `aura`（对比网页端 `src/engine/journey.ts:646-649`：卷 1 Boss 后开 `wing`、卷 2 Boss 后开 `aura`） | **V1** |
| **5** | 文字 `10:20` | Boss 触发特殊机制（如断首）的入场动画没看到，想要 Boss 跳到老虎机上用一刀/动作破坏锁定轴 | **真 Bug A**：`battle_scene.gd` (L162) 调用 `boss_fx.play_intro(eid, state, boss_drama.skipped or quick)`，玩家点关诗句横幅或开 `3×/4×` 加速时整段入场动画被吞掉！<br>**真 Bug B**：`EnemyRig` 在 `stage_world`（layer 0），`SlotMachine` 在 `ui_layer`（layer 10），Boss 下跳到造化轮上会被机台遮挡！ | **V1** |
| **6** | 图4 `1033_media` | 大捷赐礼/升级界面顶栏的 `牌库 · 10` 希望能点击，并在旁边加一个查看异兽部位的按钮，方便对比选牌选骨 | `godot/scenes/journey/journey_scene.gd` (L80–L82) 仅在 `sc=="reward"` 时创建了静态 `Label` `牌库 · %d`，既不可点击，也没有查看兽骨部位的入口 | **V2** |
| **7** | 用户直述 `10:28` | 制作全局 `F12` 调试界面，可实时调试攻击力、生命值、护盾等战斗属性并直接跳到后关测试 Boss | 工程目前无运行时调试面板；需挂载在 `SceneRouter`（Autoload）独立 `CanvasLayer`（layer 120） | **V2** |

---

# 第二部分：V1 详细代码改动指导（需求 #1–#5）

## V1.1 「古方 · 十大真灵」弹窗图文卡片升级（需求 #1）

**涉及文件**：
- 修改：`godot/scenes/ui/codex_scene.gd`（扩展 `recipe_line` 或新增 `CodexScene.recipe_card(rid, owned_parts, focus, status_text)` 共享构建器）
- 修改：`godot/scenes/battle/battle_scene.gd`（`_open_recipe_guide()` L786–L814）

**详细实现**：
1. **单张真灵配方卡布局**（推荐 `468 × 148` px，双列 `GridContainer`，弹窗扩至 `1020 × 680` px，确保 1920×1080 内不超界、可滚动）：
   - **左侧：真灵本体立绘缩略框**（`92 × 116` px）：
     - 宣纸淡墨背景 + 青铜圆角边框（`focus` 时金红高亮脉冲，`可凑成` 时翡翠亮边）；
     - 加载 `DataDB.spirit_texture(rid)`（按比例居中保留完整轮廓）；
     - 右下角小签标注基础倍率（如 `×5.0`）。
   - **右侧上方**：真灵名称（`brush` 24pt）+ 状态徽章（`可凑成` 翡翠底 / `差一轴` 琥珀底 / `待收集` 暗灰底）。
   - **右侧中部：迷你部件原画公式条**：
     - 严格按 `["head", "body", "tail"]` 三组渲染，组间用金色 `+` 连接，组内若有多个候选部位（如 `鹿首 或 四角灵鹿首`），用斜杠 `/` 或紧密并排展示；
     - 每个候选部件渲染为一个 **迷你玉简图标框**（`46 × 46` px，`TextureRect` 显示 `DataDB.part_texture(pid)` + 底部 1 行精简短名，悬停 `tooltip_text` 显示完整部位名/五行/攻盾/词条）；
     - **高亮逻辑**：`owned_parts.has(pid)` → 翡翠金边 + 亮色原画 + 右上小勾 `✓`；未拥有 → 暗灰描边 + 降低饱和/透明度（`modulate = Color(0.68, 0.68, 0.68, 0.65)`）。
   - **右侧下方**：简洁 1–2 行真灵效果描述（`r.get("description", r.get("hint", ""))`，清晰可读）。
2. **复用**：`CodexScene` 与 `battle_scene.gd._open_recipe_guide()` 均复用同一构建函数，确保风格与高亮状态完全一致。

## V1.2 造化轮滚轴槽格展示额外特殊属性 + 悬停详情（需求 #2）

**涉及文件**：
- 修改：`godot/scenes/ui/ink_part_tile.gd`（新增静态方法 `short_effect(p: Dictionary) -> String`）
- 修改：`godot/scenes/battle/slot_machine.gd`（`_Strip._draw()` L1002–L1026，及悬停滚轴窗口显示 `InkPartTile` 完整详情浮卡）

**详细实现**：
1. **新增 `InkPartTile.short_effect(p: Dictionary) -> String`**：
   - 将冗长描述浓缩为适合滚轴窄槽（宽约 140–240 px）的高信息密度短句（≤10 字，无句号）：
     - 若 `float(p.get("addMult", 0)) > 0` 且无特殊描述：返回 `"+%.2g倍"`（去掉多余小数零，如 `+0.3倍`）；
     - 读取 `desc := str(p.get("description", ""))`：
       - 若为 `"高额基础攻防，无额外词条。"` 或为空 → 返回 `""`（仅在有 `addMult` 时展示倍率）；
       - 优先做精准规则浓缩（保持原意、绝对直观）：
         - `"回复 6 点气运。"` → `"回6气运"`
         - `"抽 1 张牌。"` → `"抽1牌"`
         - 通用正则/字符串精简：`回复`→`回`、`点气运`→`气运`、`点护盾`→`盾`、`基础攻击`→`基攻`、`基础护盾`→`基盾`、`倍率`→`倍`、`张牌`→`牌`、`本回合`→`本回`、`下回合`→`下回`、`。`→`""`，若同时有 `addMult > 0` 且文案未提倍率则前置 `"+%.2g倍 "`。
     - 保持 `desc` 非空且非通用文案的部件（如凤凰真羽、白狐首、腾云蛟躯、枯骨尾、金猊爪等）**100% 在滚轴内显示**！
2. **更新 `slot_machine.gd` `_Strip._draw()`**：
   - 保持现有宣纸玉简底纹、左侧部件原画、右上标题、五行门类与右下角朱砂「攻」印 + 玉青「盾」印不变；
   - 在标题/五行行下方、攻盾印**上方或左侧空白区**绘制一条醒目的 **朱砂/琥珀小签条** 展示 `short_effect(p)`（如凤凰真羽显示 `回6气运` 琥珀金底暗墨字，白狐首显示 `抽1牌` 翠青底），自动根据 `narrow := w < 270.` 调整字号（`12–14pt`）与最大宽度，**绝对不得与右下角 `攻/盾` 徽标或文字行重叠**；
   - 若同时存在 `special`（稀有/蜕变/附魔）与 `short_effect`，`marks` 简标紧跟五行行右侧或标题旁小角标，留出完整一行给 `short_effect`。
3. **悬停详情浮卡**：
   - 在 `slot_machine.gd` 为每个滚轴窗口绑定悬停计时（悬停约 `0.22s` 且非旋转中、非盲转中、非拖拽卡牌中），在窗口上方安全区弹出一个非阻塞（`MOUSE_FILTER_IGNORE`）的 `InkPartTile` 完整详情浮卡（展示当前停位完整原画、完整 `description`、`permAttackBonus`/`permShieldBonus` 与 `enchants`），鼠标离开或开始转轮时立即隐藏。

## V1.3 醒目带图像的听牌提示（需求 #3）

**涉及文件**：
- 修改：`godot/scenes/battle/battle_scene.gd`（`near_recipes` 增加返回 `missingPartId`，改造 `recipe_hint` 为自定义 2.5D 视觉按钮）

**详细实现**：
1. **扩展 `near_recipes(st)` 返回字段**：
   - 在每条命中记录中增加 `"missingPartId": str(slot.partId)`（首个匹配缺失轴的目标部位 ID）和 `"missingPartIds": Array[String]`，确保直接拿到真实贴图 ID。
2. **将 `recipe_hint` 升级为高对比度朱金带图提示卡**（置于造化轮顶栏右上/右侧显眼位置，例如 `size = Vector2(360–460, 56)` 或微微上浮贴合造化轮上沿，确保不遮挡中心 `攻/盾/倍` 徽标与敌方意图旗）：
   - **视觉**：深翠金边/朱砂暗金 2.5D 凸起底板 + 呼吸金红边框脉冲（遵循 `simple` 模式降级静态）；
   - **左端**：**缺失部位真实原画缩略图**（`42 × 42` px，暖宣纸小方框 + 重墨描边，显示 `DataDB.part_texture(missingPartId)`）！
   - **箭头**：金色毛笔 `→`；
   - **中右文字**：加粗清晰两行：
     - 第 1 行：`差【躯·白马躯】`（琥珀金醒目大字 16pt）
     - 第 2 行：`成真灵「夫诸」 (+1)`（象牙白 13pt）
   - **右端**：**目标真灵原画头像**（`44 × 44` px，`DataDB.spirit_texture(recipeId)`，带金圈微光）！
   - **交互**：点击打开 `_open_recipe_guide()` 并高亮该真灵；悬停显示所有其他听牌条目简表。

## V1.4 修复战役第 4 轴（翼轴）与第 5 轴（象轴）无法解锁的真 Bug（需求 #4）

**涉及文件**：
- 修改：`godot/scenes/journey/journey_scene.gd`（`_ready()`、`_finish_step()`、`_render_altar()`、新增 `_ensure_act_reels()` 与 `_show_expand_notice(axis_name)`）
- 提示：**不修改 `godot/core/journey.gd` 或 `godot/core/setup.gd`！**

**已核实根因与完整修复逻辑**：
- 现状：`ShanhaiSetup.initial_reels()` 只创建 `head`, `body`, `tail` 3 个轴且全部 `unlocked: true`；`_render_altar()` 里 `b.reels.filter(func(r): return not r.unlocked)` 永远为空；过关进入卷 2 / 卷 3 也从未往 `b.reels` 追加 `wing` / `aura`。所以玩家打到卷 3 相柳还是只有 3 个轴！
- **修复规则（对齐网页端 `src/engine/journey.ts:646-649` 并兼容造物坛提前启封）**：
  1. **通用 helper `_has_axis(axis: String) -> bool`** 与 **`_unlock_axis(axis: String) -> bool`**：
     - 若 `journey.battle.reels` 中已有 `r.axis == axis` 且 `not r.unlocked` → 设为 `r.unlocked = true`，返回 `true`；
     - 若完全不存在 `axis` → 追加 `var nr := ShanhaiSetup.start_reel(axis, DataDB.initial_slots[axis].duplicate())`，若存在 `wing`/`aura` 固定在 index 3 / index 4（先补 `wing` 再补 `aura`，保证槽位顺序永远是 `head, body, tail, wing, aura`），返回 `true`；
     - 同步保存 `SaveManager.current_run = journey`（测试模式下跳过落盘）。
  2. **过卷自动扩轴（`_finish_step()`）**：
     - 仅在 `journey.mode == "campaign"` 时：
       - 从卷 1 进入卷 2（击败刑天/卷 1 Boss）→ 自动调用 `_unlock_axis("wing")`，弹出醒目的 **「造化轮扩轴 · 启封第 4 轴【翼轴】」** 横幅（带翼轴默认部件图标展示）；
       - 从卷 2 进入卷 3（击败饕餮/卷 2 Boss）→ 自动调用 `_unlock_axis("aura")`，弹出 **「造化轮扩轴 · 启封第 5 轴【象轴】」** 横幅。
  3. **造物坛提前启封（`_render_altar()`）**：
     - 检查是否缺少已解锁的 `wing`（第 4 轴）或 `aura`（第 5 轴，仅在已拥有 `wing` 后开放或同时显示提示「需先启封翼轴」）；
     - 按钮明确显示：`启封第 4 轴 · 翼轴` / `启封第 5 轴 · 象轴`（附简短说明：`新增独立转轴，可同时拼装翼部/天象加成`），点击即可提前启封并立即返回地图！
  4. **旧存档自动修复补救（`_ready()`）**：
     - 当 `journey.mode == "campaign"` 且 `act >= 2` 却无已解锁 `wing` → 自动 `_unlock_axis("wing")`；
     - 当 `act >= 3` 却无已解锁 `aura` → 自动 `_unlock_axis("aura")`；
     - 顶部弹出温和提示条（如 `已为您补启当前卷次应有的第 4/5 轴（翼轴 / 象轴）`），玩家读取之前打到相柳的存档即可**立刻解锁 4 轴与 5 轴**！

## V1.5 修复 Boss 开场动画被误吞 + 升级为前景跃上造化轮劈轴（需求 #5）

**涉及文件**：
- 修改：`godot/scenes/battle/battle_scene.gd`（`_opening()` L155–L163、把 `boss_fx` 挂到前景层）
- 修改：`godot/scenes/battle/boss_mechanic_fx.gd`（增加前景 Boss 跃击本体代理绘制、允许点击跳过诗句后正常播放入场动作）
- 修改：`godot/presentation/event_director.gd`（确保 `boss_fx` 层次正确，二阶转阶段也走前景层）
- 微调：`godot/scenes/battle/slot_machine.gd`（确保刑天劈中瞬间机台产生明显下沉震动与金属裂纹爆裂）

**已核实根因与完整修复**：
1. **修复误吞 Bug（`battle_scene.gd:155-163`）**：
   - 旧代码：`await boss_fx.play_intro(eid, state, boss_drama.skipped or quick)`
   - 问题：玩家在 `BossDrama` 诗句画面点一下鼠标（只想跳过文字看动作），或者设置了 `3×/4×` 速度，`boss_fx.play_intro` 会直接收到 `instant=true` 把整段劈轴动作吞掉！
   - 新逻辑：
     - `var skip_only_simple := bool(SaveManager.prefs.get("simple", false)) or not vfx.quality`
     - `boss_drama.show_boss(eid, false, duration)` 结束后，**无条件调用 `await boss_fx.play_intro(eid, state, skip_only_simple)`**！（即使玩家点了诗句画面也立即切入震撼的 Boss 跳轮入场动作；且若玩家在跳轮动作期间**再次点击/按空格/ESC**，仍可跳过跳轮动画直接落定结果，绝不卡死！）
     - 对 `BossMechanicFx` 首次开场动作（`cue == "intro"`），将速度倍率 clamp 到 `clampf(speed, 1.0, 1.6)`，保证开 `4×` 战斗速度时依然能看清刑天跃起劈轴！
2. **修复遮挡 Bug：前景 Boss 跃击代理（`boss_mechanic_fx.gd` 挂入 `ui_layer` 高层）**：
   - 现状：`boss_fx` 若挂在 `stage_world`（layer 0），而 `slot_machine` 在 `ui_layer`（layer 10），Boss 下跳到老虎机窗口时会被青铜机身挡在后面！
   - 修复：
     - 将 `boss_fx`（或 `boss_fx.reparent`/`add_child` 到 `ui_layer`，`z_index = 48`）置于 **`SlotMachine` 之上、`BossDrama` 之下**（确保刑天跳下来可以**清晰地踩在青铜造化轮顶盖与首轴窗口前方**！）；
     - 同步调整 `vfx` 坐标换算（`_target` / `hand` / `mouth` / `center` 统一使用 `get_global_transform_with_canvas()` / `InkDepth.between`）；
     - 在非 `_quick` 且演出期间，**临时隐藏后景 `enemy` 本体，并在 `boss_fx._draw()` 中绘制前景 Boss 跃击代理**（复用 `DataDB.enemy_texture(_enemy)`，随高度计算真实落地椭圆阴影、纵深放大 `1.0 → 1.48`、起跳蓄力倾斜、下劈挤压拉伸 `squash & stretch`、以及翻转落回敌位轨迹）；
     - 重点打磨 **刑天（`xingtian`）开场**：
       1. `0.00–0.32`: 刑天从敌位纵身跃起，跨越舞台中线**实打实跳到造化轮首轴上方正前方**，机身下方投下浓重阴影；
       2. `0.32–0.48`: 悬停举起巨型青铜干戚战斧蓄力（金墨光弧环绕斧刃）；
       3. `0.48`: 狠狠劈落砸中首轴（支持如果首轴当前有锁魂钉/锁定标记时，同时爆出碎裂火花！），触发 **2 帧《雾山五行》黑白水墨冲击帧** + 金属碎屑火花 + 机台瞬时下沉震动 12px + 首轴弹出**立体斜裂斧痕与交叉暗铜断链** + 躯轴亮起 `×2` 琥珀脉冲角标 + 弹出大印「断首 · 首轴停算（躯轴攻防×2）」；
       4. `0.60–0.98`: 刑天借力后空翻跃回右侧敌位并显形后景 `enemy`！
     - 同步让其余 6 大 Boss（`taotie` 俯冲张口咬轮、`qiongqi` 俯冲劈善恶印、`luwu` 落金符诏、`gonggong` 巨浪倒灌逆序、`zhuyin` 日月巨目劈天、`chaos` 浑沌古镜悬轮）与机制精英（`dijiang` 掠轮泼墨、`fox` 跃空抛丝缠轴、`gudiao`/`fei` 抛掷腐骨）均在前景层完整呈现，绝不被机台遮挡！
     - `_finish()`（含 `skip()` 与异常保护）保证 100% 恢复 `actor.visible = true` 并清空代理绘制。

---

# 第三部分：V2 详细代码改动指导（需求 #6–#7 + 测试与打包）

## V2.1 局外顶栏「牌库 · N」可点击 + 旁增「兽骨 · N」按钮（需求 #6）

**涉及文件**：
- 修改：`godot/scenes/journey/journey_scene.gd`（顶栏 L78–L86 + 新增 `_open_deck_modal()` 与 `_open_parts_modal()`）

**详细实现**：
1. **顶栏常驻双按钮**（在 `reward` / `map` / `forge` / `altar` / `market` / `event` / `rest` 全部局外页统一显示，位于 `返回主屏` 左侧，排列整齐不拥挤）：
   - **按钮 1：`牌库 · N`**（保留卷轴图标 `DataDB.item_texture("scroll")`，青铜暗金描边按钮，点击弹出 `_open_deck_modal()`）；
   - **按钮 2：`兽骨 · N`**（紧挨 `牌库 · N` 左侧或右侧，建议顺序为 **`[兽骨 · N]` `[牌库 · N]` `[返回主屏]`** 或 **`[牌库 · N]` `[兽骨 · N]` `[返回主屏]`**，配兽骨/齿轮小图标，点击弹出 `_open_parts_modal()`）；`N` 为当前全部已解锁轴的未禁用槽位总数（如 `18`）。
2. **「当前牌库」弹窗（`_open_deck_modal()`）**：
   - 半透浓墨遮罩 + 居中宣纸/漆金大框（约 `1420 × 820` px，点击遮罩或右上「关闭」/ ESC 关闭）；
   - 内含 `ScrollContainer` + 5 列 `GridContainer`，将 `journey.battle.deck` 中每一张灵牌渲染为 **可微倾交互的 `InkCardWidget`**（紧凑尺寸约 `176 × 246` px），顶部汇总数量、稀有度分布与可淬炼数量。
3. **「当前异兽部位（兽骨）」弹窗（`_open_parts_modal()`）**：
   - 同样约 `1520 × 860` px 居中大框，提供两个清晰切换页签：
     - **页签 1：已装兽骨（按轴分组）**：按 `首轴 / 躯轴 / 尾轴 / 翼轴 / 象轴` 分区显示，每个分区标题标明 `首轴（6 枚）`；内部用 `GridContainer` 渲染该轴每个槽位的 **`InkPartTile`**（`compact = true`，完整展示原画、五行门类、攻盾印、附魔/稀有度及**完整词条说明**），未解锁的 `翼/象` 轴灰显提示「前往造物坛或击败卷主启封」。
     - **页签 2：真灵配方速览**：直接复用 V1.1 的 **`CodexScene.recipe_card`** 组件，按当前拥有部件自动排序高亮 `可凑成` / `差一轴`，让玩家在大捷赐礼选牌选骨、鬼市买物、铸炉淬炼时一目了然自己该凑哪尊真灵！

## V2.2 全局 `F12` 实时调试面板（需求 #7）

**涉及文件**：
- 新增：`godot/scenes/ui/debug_panel.gd`（`class_name DebugPanel`, `extends CanvasLayer`）
- 修改：`godot/presentation/scene_router.gd`（启动时挂载唯一持久 `DebugPanel` 实例，仅非 `--no-save` 或显式调用时开放快捷键响应，避免干扰 headless 回归）

**UI 与交互规范**：
- `layer = 120`（高于战斗 HUD、弹窗与过场动画），面板约 `560 × 760` px 居中或右上可拖动/固定面板，深漆青铜底 + 鎏金标题栏 `【F12】山海调试台（测试用）`，按 **`F12`** 或点击右上 `×` 随时切换显示/隐藏；
- 隐藏时 `visible = false` 且绝不阻塞鼠标/键盘输入；显示时拦截面板内点击（防止误触背后滚轴/卡牌）；
- 支持**实时自动同步当前场景类型**（主屏 / 战斗 / 行旅图 / 奖励等），打开即读取最新 `BattleScene.state` 或 `SaveManager.current_run`。

**完整功能分组（必须全部可用、所点即所得）**：

1. **玩家属性调试（战斗 & 局外通用）**
   - **生命 / 最大生命**：两个 `SpinBox`（`1..99999`）+ `应用`；快捷按钮：`回满`、`+50 HP`、`+500 HP`、`9999 血`
   - **当前护盾**（战斗中）：`+50`、`+200`、`清零`
   - **攻击力与倍率**（战斗中）：
     - 本回额外攻击 `spell.attack`：`+50`、`+200`、`+1000`
     - 全部已装部位永久加攻 `permAttackBonus`：`+20`、`+100`
     - 常驻全局倍率 `bonusMult`：`+1`、`+5`、`+20`
     - `重置调试加攻`（清零 `spell.attack` 与 `bonusMult`）
   - **资源**：灵气 `energy`（`+3` / `设为 99`）、余转 `spinsLeft`（`+5` / `设为 99`）、锁魂钉 `freeLocks`（`+5` / `设为 99`）、贝币 `gold`（`+200` / `+1000`）

2. **敌方与战斗控制（仅战斗场景生效）**
   - 敌方血量：`设为 1（秒杀）`、`扣至 50%（测二阶）`、`清零敌盾`
   - 快捷结算：`直接获胜（进大捷赐礼）`（复用正常胜利结算流转至 `journey_scene` 奖励页并保留进度）、`重置本回合`

3. **转轮与机制快捷测试（战斗 & 局外通用）**
   - `启封第 4 轴（翼轴）`、`启封第 5 轴（象轴）`、`全开 5 轴`（立刻重建/刷新 `SlotMachine` 与 `BeastRig`！）
   - **一键凑齐十大真灵**：下拉选择任意真灵（夫诸/应龙/凤凰/饕餮/穷奇/玄武/毕方/九尾天狐/白泽/麒麟等 `DataDB.recipe_order`），点击「立即装填」直接把其所需首/躯/尾槽位设为当前停位（必要时自动补入对应部件到该轴槽池），进入 `modify` 阶段并刷新preview与异兽显示！
   - ** Boss 机制演练**：`重播当前 Boss 开场动画`、`触发/解除刑天断首（首轴）`、`切换帝江盲转`

4. **跳关与直达后期 Boss**
   - **跳卷行旅图**：四个按钮 `卷1·南山`、`卷2·西山`、`卷3·北冥`、`卷4·大荒`（若当前无旅途则自动创建 `campaign` 旅途，并自动解锁对应卷次的 4 轴/5 轴，生成该卷地图并进入 `journey_scene.tscn`！）
   - **直达任意敌人 / Boss 战**：下拉框列出全部 23 名敌人（将 7 大 Boss `xingtian / taotie / qiongqi / luwu / gonggong / zhuyin / chaos` 与机制精英 `dijiang / fox / gudiaoElite / xiangliu` 排在最前并标注 `[Boss]/[精英]`），点击 **`开战（播完整开场）`** → 直接创建对应高战力或保留当前旅途的战斗，切换至 `battle_scene.tscn`（`skip_intro = false`）并完整播放开场动画！
   - **直达局外节点**：`大捷赐礼`、`造物坛`、`天工铸炉`、`山海鬼市`、`松崖歇息`、`山海奇遇`（直接切入对应场景供快速测试 UI）。

**状态刷新与安全约束**：
- 每次改动 `BattleScene.state` 后，立即调用 `battle._refresh_all(state)`，并同步写入 `battle.journey["battle"] = state`（测试模式下不落盘）；
- 面板内不改动 `godot/core/` 任何文件；若未来需要发行关闭，可在标题或脚本顶部保留单一常量 `const ENABLED := true` 开关（本版默认开启以便玩家直接用 `F12` 测试）。

## V2.3 回归测试、专项截图与 Windows Release 导出

**扩展 `godot/tests/depth_checks.gd`（新增 V1+V2 断言组）**：
1. `CodexScene.recipe_card` / `_open_recipe_guide()` 验证：全部 10 尊真灵配方卡包含真实 `spirit_texture` 与所有候选 `part_texture` 节点，拥有部件高亮状态正确；
2. `InkPartTile.short_effect()` 验证：覆盖 `phoenixFeather`/`feather`（含凤凰真羽 `回6气运`）、`fox`（`抽1牌`）、无额外词条部件返回空、有 `addMult` 部件返回倍率提示；
3. `near_recipes()` 验证：命中项包含非空 `missingPartId` 且对应 `DataDB.part_texture()` 非空；`recipe_hint` 视觉子节点含部位缩略图与真灵缩略图；
4. 4/5 轴扩轴修复验证：
   - 构造卷 1 完成进入卷 2 → 自动拥有 `wing` 轴且 `unlocked == true`；
   - 构造卷 2 完成进入卷 3 → 自动拥有 `aura` 轴且 `unlocked == true`；
   - 构造卷 3 相柳旧存档（仅 3 轴）进入 `JourneyScene` → 自动补齐 `wing` 与 `aura` 并达到 5 轴；
   - 造物坛 `_render_altar()` 在仅 3 轴时正确显示「启封第 4 轴 · 翼轴」按钮；
5. Boss 开场不被误吞 & 前景层次验证：
   - `BossMechanicFx` 处于 `SlotMachine` 同层之上（`z_index` / canvas layer 高于 `SlotMachine`），刑天 `play_intro` 中段 `enemy.visible == false` 且前景代理激活，`skip()` / 结束后 `enemy.visible == true` 且零残余；
   - `battle_scene._opening()` 在玩家点击跳过 `BossDrama` 后仍会进入 `boss_fx.play_intro(..., false)`；
6. 局外顶栏 `牌库 · N` 与 `兽骨 · N` 弹窗验证：在 `reward` / `map` / `rest` 等页面均存在且可点击打开对应弹窗，包含 `InkCardWidget` 与 `InkPartTile` 且无空纹理；
7. `DebugPanel` 全功能烟雾测试：模拟开启面板 → 调血/加攻/加盾/加倍率/改敌血 1/全开 5 轴/一键凑齐夫诸/重播刑天开场/切到卷 3 行旅图，断言零报错、数值真实变化且关闭后恢复隐藏不挡输入。

**扩展 `godot/tests/capture_shots.gd`（新增 `57`–`62` 六张 v2.3 专项实机截图，并同步更新 `expected` 计数）**：
- `57_v23_recipe_guide_visual.png`（古方 · 十大真灵图文弹窗）
- `58_v23_reel_effects_and_tenpai.png`（造化轮滚轴槽格额外属性如凤凰真羽「回6气运」+ 醒目带图听牌提示卡）
- `59_v23_journey_deck_parts_modal.png`（大捷赐礼顶栏 `牌库`/`兽骨` 按钮及展开的「当前异兽部位」按轴分组弹窗）
- `60_v23_act3_five_reels_altar.png`（卷 3 相柳 / 造物坛 4–5 轴启封与五轴战斗验证）
- `61_v23_xingtian_fg_leap.png`（刑天**前景**真实跃上造化轮顶盖劈斩首轴瞬间，绝不被机台遮挡）
- `62_v23_debug_panel_f12.png`（按 `F12` 呼出的实时调试面板叠加在战斗场景上）

**同时顺带微修 v2.2 截图发现的 1 处小排版**：
- `51_v22_nudge_cards.png` 中 `InkPartTile` 紧凑模式下 `总攻204(+42) 总盾280(+178)` 略贴右边框 → 微调该行字体 1pt 或改为居中自适应缩字，彻底消除贴边。

**执行验证命令（隔离 HOME/缓存/存档）**：
```sh
G=/Users/a1234/homebrew/bin/godot
node scripts/build-godot-bronze.mjs --check
node scripts/build-godot-layers.mjs --check
node scripts/build-godot-journey-art.mjs --check
node scripts/check-godot-depth.mjs
"$G" --headless --path godot --import
"$G" --headless --path godot res://tests/run_golden.tscn -- --no-save
"$G" --headless --path godot res://tests/run_golden.tscn -- --no-save --depth-quality=off
"$G" --headless --path godot res://tests/depth_checks.tscn -- --no-save
"$G" --headless --path godot res://tests/capture_shots.tscn -- --suite=all --no-save
"$G" --headless --path godot --export-release "Windows Desktop" .test/godot-v2.3-final/windows/山海造化轮.exe
"$G" --headless --main-pack .test/godot-v2.3-final/windows/山海造化轮.exe --script scripts/check-godot-pack.gd -- --no-save
```

---

# 第四部分：文件改动总清单

| 操作 | 文件路径 | 核心内容 |
|---|---|---|
| **新增** | `godot/scenes/ui/debug_panel.gd` | 全局 `F12` 实时调试面板（属性/倍率/敌血/资源/开 4-5 轴/凑真灵/跳卷/直达 23 敌与 Boss 完整开场） |
| **修改** | `godot/presentation/scene_router.gd` | 挂载唯一持久 `DebugPanel`（`layer = 120`） |
| **修改** | `godot/scenes/ui/codex_scene.gd` | 新增图文真灵配方卡 `recipe_card()`（真灵立绘 + 部件原画公式条 + 拥有高亮） |
| **修改** | `godot/scenes/battle/battle_scene.gd` | 图文「古方 · 十大真灵」弹窗、带图醒目 `recipe_hint` 听牌卡、修复 `_opening()` 跳过诗句误吞 `boss_fx`、开放 `DebugPanel` 实时刷新接口 |
| **修改** | `godot/scenes/ui/ink_part_tile.gd` | 新增 `short_effect(p)` 词条精简提取 + 修复 `51` 紧凑卡底行数值贴边 |
| **修改** | `godot/scenes/battle/slot_machine.gd` | 滚轴槽格展示额外属性短签 + 悬停弹出 `InkPartTile` 完整详情浮卡 |
| **修改** | `godot/scenes/battle/boss_mechanic_fx.gd` | 升至 `ui_layer` 前景层（`z_index = 48`），实现前景 Boss 跃击本体代理（刑天真正跳上造化轮劈轴）与零泄漏回收 |
| **修改** | `godot/presentation/event_director.gd` | 配合前景 `boss_fx` 协调二阶与回合触发演出 |
| **修改** | `godot/scenes/journey/journey_scene.gd` | 修复卷 1/2 过关与造物坛/旧存档 4–5 轴解锁 Bug；全页面顶栏可点击 `牌库 · N` 与 `兽骨 · N` 双弹窗 |
| **修改** | `godot/tests/depth_checks.gd` | 新增 V1+V2 全套自动化断言 |
| **修改** | `godot/tests/capture_shots.gd` | 新增 `57`–`62` 六张 v2.3 专项场景并更新计数 |
| **可选** | `godot/project.godot` / `godot/export_presets.cfg` | 版本号升至 `2.3.0` |

**严格锁定（禁止修改）**：
- `godot/core/` 下全部 10 个核心战斗文件
- `godot/tests/golden_replays.json`、`godot/tests/run_golden.gd`
- `godot/assets/art/` 与 `godot/assets/cards/` 原始原画

---

# 第五部分：可直接交付 Codex CLI 的执行指令

```text
你是《山海造化轮》Godot 4.8 项目的主程、技术美术与 QA 工程师。
请严格按照以下任务书完成 v2.3 优化：
docs/v2.0重制/Godot-v2.3实机反馈优化与F12调试面板工程任务书.md

工程目录：/Users/a1234/project/game_dev/shanhaijing/godot/
Godot 命令：/Users/a1234/homebrew/bin/godot

严格遵守全部红线：
1. 绝对不修改 10 个核心战斗文件（combat_reducer.gd / resolution.gd / evaluator.gd / rng.gd / controls.gd / bosses.gd / clash.gd / mechanics.gd / journey.gd / setup.gd）和 golden_replays.json。
2. 绝对不覆盖原始原画。
3. 不执行 git commit / git push，不覆盖 builds/，不启动 Forward+ 窗口。
4. 全部验证使用隔离 HOME/缓存/存档目录并传 --no-save。
```

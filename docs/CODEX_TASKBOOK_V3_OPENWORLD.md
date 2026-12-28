# 《山海造化轮 v3.0 · 大荒开放世界》Codex 自动化开发任务书

> **文档用途**：本文件是面向 **Codex CLI（`@openai/codex`）** 的唯一权威研发规格与里程碑工单。
> **执行方式**：每次仅执行一个 Milestone（`M0` → `M7`），严禁跨阶段跳步；每个 Milestone 完成后必须跑通全部验收命令，并在文末进度表勾选完成项后输出结构化交接报告。

---

## 1. 环境信息与执行铁律（CODEX OPERATING RULES）

### 1.1 工作区与工具链
- **仓库根目录**：`/Users/a1234/project/game_dev/shanhaijing`
- **主开发工程**：`godot/`（Godot 4.x，当前 `project.godot` 版本 `3.0.0`，Forward Plus，1920×1080）
- **Godot 可执行文件**：`godot`（已安装于 `/Users/a1234/homebrew/bin/godot`）
- **Python 工具链**：`python3`（用于离线生成 Sprite Stacking 图集与美术占位/水墨烘焙资产）
- **既有核心回归命令（每次 Milestone 结束必须全绿）**：
  ```sh
  godot --headless --path godot res://tests/run_golden.tscn
  godot --headless --path godot res://tests/depth_checks.tscn -- --no-save
  ```

### 1.2 绝对不可违背的 6 条架构红线（HARD INVARIANTS）
1. **老虎机战斗核心零破坏**：
   - 严禁篡改以下文件的既有战斗结算、概率、五行生克、牌效与滚筒逻辑：
     - `godot/core/combat_reducer.gd`
     - `godot/core/evaluator.gd`
     - `godot/core/resolution.gd`
     - `godot/core/controls.gd`
     - `godot/core/clash.gd`
     - `godot/core/mechanics.gd`
     - `godot/core/pressure.gd`
     - `godot/core/hazards.gd`
     - `godot/scenes/battle/slot_machine.gd`
     - `godot/scenes/battle/hand_fan.gd`
   - 若因新 Boss / 新法宝 / 新部位 / 游历系命星需要新增钩子，只能以**向后兼容的增量扩展方式**接入（对旧模式/旧测试默认无副作用），确保 `run_golden.tscn` 位级一致通过。
2. **全部老模式完整保留**：
   - 标题页 `godot/scenes/title/title_screen.gd` 将【大荒游历 · 开放世界】作为绝对首位主入口，同时完整保留原有【经典四卷游历 / 问道三十六关 / 无尽天梯 / 每日残卷 / 三关试炼 / 山海图鉴】入口，不得删除旧场景与旧存档逻辑。
3. **战败惩罚严格采用方案 A（RPG 持久化保留）**：
   - 开放世界战败**绝不删档**、不清空部位/卡牌/法宝/命星/探图进度；
   - 战败后玩家元神重伤遁回最近已点亮的城镇灵泉，扣除当前持有妖丹的 **15%**（向上取整），并施加 `injuryDaysLeft = 5`（伤势期间气运上限临时 `-20%`，可进客栈休整立即清除或随经过 5 日自然痊愈）。
4. **《雾山五行》美术与配色铁律（对齐 `docs/art-direction-v1.2.md`）**：
   - 底色 60% 焦茶玄墨 `#161412` & 旧宣素纸 `#E8DEC6`；30% 徽墨 `#1A1714` / 石青 `#2E5955` / 石绿 `#4E7A6B`；10% 朱砂 `#B83423` / 赭石 `#9E6338` / 泥金 `#C99E52`。
   - **禁止**荧光青、亮黄电光、现代霓虹渐变；**禁止**给 Sprite Stacking 每一层切片单独加粗黑外描边（避免产生“千层饼黑纹”）。
5. **美术资产零阻塞原则（Procedural-First, Artist-Replaceable）**：
   - Codex 不得因缺少人工手绘 PNG/WebP 而停工。所有新增的 7 域 Sprite Stacking 图集、2 位新 Boss 立绘（`kuiniu_boss`、`yinglong_boss`）及 7 件古神部位图标，均通过 `scripts/build_stack_atlases.py` 与 `scripts/build_v3_art.py` 以严格符合《雾山五行》色盘与水墨皴法算法离线烘焙产出，并遵循固定资源路径与校验规范，便于后续人工成稿直接替换。
6. **测试隔离规范**：
   - 任何涉及 `SaveManager` 的新增状态，必须在 `SaveManager.begin_test()` 中重置，且当 `SaveManager.test_no_save == true` 时严禁写入 `user://` 磁盘，避免污染 `depth_checks.tscn` 与玩家本机存档。

---

## 2. 现有代码库精确接入锚点（EXISTING CODEBASE SEAMS）

开发前务必先阅读以下已有模块并按既有命名规范编码：

| 已有模块 | 精确路径 | 对接用途 |
| :--- | :--- | :--- |
| Autoload 数据库 | `godot/core/data_db.gd` | 新增 `world_regions / world_quests / world_npcs / world_towns / boss_ascensions / stack_atlases` 加载与纹理缓存 |
| Autoload 存档 | `godot/core/save_manager.gd` | 保留 `user://shanhai_save.json`；新增 `user://shanhai_world_slot_{1..3}.json` 开放世界存档读写与自动备份 |
| Autoload 场景路由 | `godot/presentation/scene_router.gd` | 通过 `SceneRouter.goto_scene(path, payload)` 墨晕转场，在 `overworld_scene.tscn` 与 `battle_scene.tscn` 之间传递上下文 |
| Autoload 音频 | `godot/presentation/audio_director.gd` | 扩展 7 域大地图音乐与环境底噪交叉淡入淡出、堪舆/传送/突破音效 |
| 战斗构建工厂 | `godot/core/setup.gd` | 复用 `ShanhaiSetup.create_battle(config, opening)` 注入持久构筑状态 |
| 战斗主场景 | `godot/scenes/battle/battle_scene.gd` | 在 `_ready()` 读取 `payload.get("return_mode", "")`；在 `_open_result_modal(won)`（约 L915-L960）分支处理 `return_mode == "overworld"`（胜利回写战利品、切磋无损返回、战败执行方案 A） |
| 玩家异兽骨骼 | `godot/scenes/battle/beast_rig.gd` | 大地图复用轻量化缩略版 `BeastRig`（关闭高频粒子，实时响应主形态/真灵切换） |
| 现有堆叠组件 | `godot/scenes/battle/sprite_stack.gd` | 参考 `InkSpriteStack` 的切片结构、UV 校验与 `bronze_stack.gdshader` 扩展为支持 `MultiMeshInstance2D` 的大地图堆叠引擎 |
| 画质自动降级 | `godot/presentation/ink_depth.gd` | 复用 `InkDepth.Quality { OFF, LOW, MEDIUM, HIGH }`，由独立的 `OverworldQualityGovernor` 采样 p95 驱动大地图 LOD |
| 命星天赋树 | `godot/core/roots.gd` | 保留现有 3 脉 15 节点，新增第 4 脉 `游历`（5 节点）并兼容 1~3 级强化 |
| Boss 机制与演出 | `godot/core/bosses.gd`, `godot/scenes/battle/boss_drama.gd`, `godot/scenes/battle/boss_mechanic_fx.gd` | 注册新 Boss 机制、台词与规则标签（`BOSS_RULE_TAGS`） |
| 现有敌人与部位数据 | `godot/data/enemies.json`, `godot/data/parts.json`, `godot/data/equipment.json`, `godot/data/recipes.json`, `godot/data/journey.json` | 复用 95 部位、35 基础牌、25 法宝、10 真灵、18 奇遇与已有 5 位 Boss 资产 |

---

## 3. Sprite Stacking（2D 精灵堆叠伪 3D）开放世界地图引擎规格

### 3.1 世界坐标系与可旋 2.5D 投影数学
- **网格规格**：每张大地图固定 `GRID_W = 48`、`GRID_H = 48`、`TILE_SIZE = 96.0 px`（总逻辑尺寸 `4608 × 4608 px`）。
- **相机状态（`StackCameraRig`）**：
  - `cam_pos: Vector2`（平滑阻尼追踪玩家异兽，支持中键平移预览）
  - `cam_yaw: float`（弧度制，默认 `0.0`，`Q/E` 或右键拖拽实现 **360° 自由旋转**，可选 45° 步进吸附）
  - `cam_pitch_rad: float`（默认 `deg_to_rad(52.0)`；地表压缩系数 `pitch_y = cos(cam_pitch_rad)` ≈ `0.6157`，切片抬升系数 `stack_z = sin(cam_pitch_rad)` ≈ `0.7880`）
  - `cam_zoom: float`（滚轮缩放，范围 `[0.65, 1.60]`，默认 `1.0`）
- 统一使用 `godot/scenes/overworld/stack_camera_rig.gd` 的 `world_to_screen`、`screen_to_world`、`screen_to_tile`、`tile_to_world`、`visible_world_aabb` 和 `visible_chunks`。地表、水域和迷雾共用 `ground_transform()`，角色、热区和路径沿用同一坐标系。五个角度 × 三档缩放的往返误差须小于 0.01 px。
- **单切片屏幕投影公式**：
  - 物件世界底面中心 `world_pos = (wx, wy)`，物件朝向 `obj_rot`，基准高度偏移 `base_h`，切片步长 `step_px`（默认 `3.0`），有效层数 `N`，第 `k` 层（`0 <= k < N`）：
    1. 旋转到相机空间：`rel = (world_pos - cam_pos).rotated(-cam_yaw)`
    2. 压扁至 2.5D 地面并沿屏幕 `-Y` 抬升切片：
       `screen_pos(k) = Vector2(rel.x, rel.y * pitch_y - (base_h + k * step_px) * stack_z)`
    3. 切片的两条局部轴先旋转 `obj_rot - cam_yaw`，再将各自的 Y 分量乘以 `pitch_y`。最后统一应用缩放和视口中心偏移。

### 3.2 渲染合批、分块剔除与深度排序（性能红线）
- **Chunk 分块**：`48×48` 划分为 `6 × 6 = 36` 个 `8×8` Chunk；相机移动/旋转时计算视锥 AABB + 1 格安全边距，只更新和显示可见 Chunk。最小缩放 0.65 且旋转 45° 时可能同时覆盖 36 个 Chunk。
- **双轨渲染管线（杜绝旋转穿插 & 控制 Draw Call ≤ 120）**：
  1. **地表与流动水域层（z_index = -100）**：单张 Chunk 宣纸地形网格 + `overworld_water_ink.gdshader` 水域/毒泽/赤水层。
  2. **静态与建筑 Sprite Stacking 合批层（`StackWorldRenderer`）**：
     - Chunk 仅作空间索引。在启用 Y 排序的 `WorldSortRoot` 下复用相机空间深度带，每带高 `64 px`，跨 Chunk 统一按底面深度排序，再按切片 `k` 升序写入。先设 `TRANSFORM_2D` 和 `use_custom_data = true`，再设置 `instance_count`。
     - 玩家所在带拆为 `player_band_back` 和 `player_band_front`，底面深度小于等于玩家的地物放在后方。两组排序锚点分别位于玩家屏幕 Y 的 −0.5 和 +0.5 px，画面上限为 60 个 MultiMesh。
     - 累计转角达到 `0.008 rad`、LOD 切换或地图重建时重排。使用旋转轴上的固定带原点，纯平移仅更新公共偏移、进出视锥的带及玩家跨过的分界。
  3. **动态实体 Billboard 层（`MapEntityLayer` + `PlayerOverworldBeast`，开启 `y_sort_enabled = true`）**：
     - 玩家异兽、野生异兽、异兽 NPC 使用 Billboard `BeastRig` / `EnemyRig`（永远面朝屏幕，按移动方向左右翻转），脚下挂 3 层 Sprite Stack 青铜/云纹底座与落地软墨影；
     - 每帧按当前 `cam_yaw` 更新其实体屏幕坐标 `(rel.x, rel.y * pitch_y)` 与深度带的前后关系，与周围 3D 堆叠山体/建筑自然遮挡。
  4. **GPU 水墨战争迷雾层（`InkFogMap`，z_index = 80）**：
     - 覆盖可见区域的世界空间矩形，将世界 UV 映射至 `48×48` `ImageTexture` 探索遮罩，配合 `overworld_fog_mask.gdshader` 渲染流动墨云。
  5. **天气粒子与全局宣纸纹理（z_index = 90）**：复用区域天气粒子与轻量纸纹叠加。

### 3.3 `MultiMeshInstance2D` `INSTANCE_CUSTOM` 数据打包规范
`overworld_sprite_stack.gdshader` 严格解析如下 4 通道 `INSTANCE_CUSTOM`：
- `INSTANCE_CUSTOM.r`：图集列索引归一化 `col_u`（切片帧在图集中的水平起始 UV）
- `INSTANCE_CUSTOM.g`：图集行索引归一化 `row_v`（切片帧在图集中的垂直起始 UV）
- `INSTANCE_CUSTOM.b`：高度归一化 `slice_t = float(k) / max(1.0, float(N - 1))`（用于底层冷松烟靛 AO、顶层暖宣高光、`t^2` 风浪摆动）
- `INSTANCE_CUSTOM.a`：打包编码 `clampf(wind_amp, 0.0, 1.0) * 0.49 + (0.5 if highlight else 0.0)`。顶点阶段用 `hl = step(0.5, a)`、`wind = clamp((a - hl * 0.5) / 0.49, 0.0, 1.0)` 解码，通过 varying 传给片元阶段。
- Shader `uniform` 规范：`atlas_cell_uv: vec2`（单格 UV 尺寸）、`time_sec: float`、`wind_dir: vec2`、`shadow_tint: vec3`（默认 `#161B26`）、`top_light_tint: vec3`（默认 `#F4E9D2`）、`region_tint: vec3`、`edge_ink: float`（仅冠层与底层）、`daylight_factor: float`（供章尾昼夜与凶犁旱涝实时驱动）。

### 3.4 四档画质 LOD 规范（联动 `InkDepth.Quality`）
| `InkDepth.Quality` | 山峰/主城切片数 | 树木/地标切片数 | 步长倍率 | 描边与天气 | 目标帧时 |
| :--- | :---: | :---: | :---: | :--- | :--- |
| `HIGH (3)` | 16~24 层 | 10~14 层 | 1.0× | 顶/底轻墨轮廓 + 全天气粒子 + 流动墨雾 4 Octaves | p95 ≤ 16.7ms |
| `MEDIUM (2)` | 8~12 层 | 5~7 层 | 2.0× | 轻墨轮廓 + 半量粒子 + 墨雾 3 Octaves | p95 ≤ 14.0ms |
| `LOW (1)` | 4~6 层 | 3~4 层 | 4.0× | 关风摆 + 精简粒子 + 墨雾 2 Octaves | p95 ≤ 12.0ms |
| `OFF (0)` | 1 层（预烘焙列） | 1 层 | — | 纯 2.5D 单张烘焙图 + 静态淡墨雾 | p95 ≤ 10.0ms |

大地图独立采样 2 秒窗口的 p95。连续 3 个窗口超过 HIGH 17.5 ms、MEDIUM 16.5 ms 或 LOW 20 ms 时降一档。连续 10 个窗口 ≤ 13.5 ms 时恢复一档，自动档最高 MEDIUM，手选档以用户所选档位为上限。战斗 `InkDepth` 的 22/35 ms 阈值保持原样。

### 3.5 离线图集烘焙管线（`scripts/build_stack_atlases.py`）
- **CLI 接口**：
  ```sh
  python3 scripts/build_stack_atlases.py --region all --out godot/assets/overworld/stacks --meta godot/data/stack_atlases.json
  ```
- **生成内容**：为 7 张地图（`taishan`, `guishan`, `gouwu`, `liubo`, `jiushan`, `xiongli`, `zhangwei`）各生成 1 张 `2048×2048` 透明 PNG 切片图集（采用 `128×128` 单元，内留 `4px`，列 0–14 共 180 张切片，列 15 存放 13 张 OFF 烘焙图），每张图集包含该域全部地物原型：
  - `peak_a`, `peak_b`（特色山峰，20层）
  - `tree_a`, `tree_b`（枯木/杻木/玉柱/礁岩/毒藤/焦木/冰刺，12层）
  - `town_major`, `town_minor`（主城楼阁/营寨聚落，16层）
  - `waypoint`（山海传送灵枢石碑，12层）
  - `boss_altar`（镇域 Boss 专属封印祭坛，20层）
  - `chest_plain`, `chest_hidden`, `spring`, `stele`, `special_prop`（明箱/隐箱/灵泉/古碑/域专属机关如精卫石桥/九峰祭坛/青铜巨鼎，8~14层）
- **自动视觉质量要求**：使用 Pillow 11.3 与 Python 标准库，无需 NumPy。使用确定性噪声高度场 + 屋檐/峭壁几何轮廓 + 水墨干笔 Alpha 边缘扰动 + 每域专属《雾山五行》矿彩色盘 + 最末列生成单张 2.5D 预烘焙图（供 `Quality.OFF` 使用）。

---

## 4. 核心 JSON Schema 与 GDScript 接口规范

### 4.1 `godot/data/world_regions.json`（七域总配置 Schema）
7 个固定 `regionId`（按主线推荐顺位 1→7）：
1. `taishan`（太山疫野 · 东山经 · Boss `fei_boss`）
2. `guishan`（邽山恶风谷 · 西山经 · Boss `qiongqi_boss`）
3. `gouwu`（钩吾玉涧 · 北山经 · Boss `taotie_boss`）
4. `liubo`（东海流波山 · 大荒东经 · Boss `kuiniu_boss`）
5. `jiushan`（九山毒泽 · 海外北经 · Boss `xiangliu_boss`）
6. `xiongli`（凶犁南极丘 · 大荒东经 · Boss `yinglong_boss`）
7. `zhangwei`（章尾赤溟山 · 大荒北经 · Boss `zhulong_boss`）

单域数据结构：
```json
{
  "id": "taishan",
  "order": 1,
  "name": "太山疫野",
  "classicRef": "东山经 · 太山",
  "requiredRealm": 1,
  "bossId": "fei_boss",
  "sealId": "seal_taishan",
  "palette": {
    "ground": "#D6C5A3",
    "tint": "#9E7E52",
    "shadow": "#1F221C",
    "accent": "#8F3A26",
    "fog": "#7A7E6E",
    "water": "#4A5240"
  },
  "wind": { "dir": [1.0, 0.2], "strength": 0.35 },
  "weather": "miasma_spores",
  "musicSuite": "south",
  "envRule": "miasma_zones",
  "normalEnemies": ["xingxing", "lushu", "yulu"],
  "eliteEnemies": ["gudiaoElite"],
  "enemyHpScale": 1.0,
  "goldRange": [25, 42],
  "towns": [
    { "id": "taishan_camp", "name": "避疫营", "tier": "major", "facilities": ["tavern","market","forge","cards","altar","roots","inn","auction"] },
    { "id": "taishan_spring_post", "name": "青泉驿", "tier": "minor", "facilities": ["tavern","market","inn"] }
  ],
  "nextRegions": ["guishan"],
  "stackAtlas": "res://assets/overworld/stacks/taishan_atlas.png"
}
```

### 4.2 `godot/data/boss_ascensions.json`（七大 Boss 专属奖励与神性蜕变 Schema）
```json
{
  "fei_boss": {
    "bossPartId": "feiHead",
    "moltAxis": "body",
    "moltTier": 1,
    "unlockFeature": "town_enchant",
    "unlockAxis": "",
    "nextRealm": 2,
    "sealName": "太山辟疫印",
    "divineBranches": [
      { "id": "divine_purify_body", "name": "净泉圣躯", "bonusAttack": 8, "bonusShield": 14, "addMult": 0.6 },
      { "id": "divine_plague_body", "name": "行瘟凶躯", "bonusAttack": 16, "bonusShield": 6, "addMult": 0.8 }
    ]
  }
}
```
完整 7 Boss 解锁矩阵：
- `fei_boss` → 部位 `feiHead`【太山白首】 + 躯轴蜕变 + 解锁铸炉附魔 + 兽阶 2
- `qiongqi_boss` → 部位 `qiongqiHide`【逆风猬躯】 + 首轴蜕变 + 解锁鬼市与主城拍卖行 + 兽阶 3
- `taotie_boss` → 部位 `taotieMaw`【腋目贪口】 + 尾轴蜕变 + **解锁第 4 轴 `wing`** + 兽阶 4
- `kuiniu_boss` → 部位 `kuiniuDrum`【流波雷足】 + 翼轴蜕变 + 解锁铸炉**双附魔** + 兽阶 5
- `xiangliu_boss` → 部位 `xiangliuCrown`【九首毒鳞】 + 任一轴二阶蜕变 + **解锁第 5 轴 `aura`** + 兽阶 6
- `yinglong_boss` → 部位 `yinglongWing`【南极苍翼】 + 天象轴蜕变 + 解锁大地图**全地形御空** + 兽阶 7
- `zhulong_boss` → 部位 `zhulongEye`【赤溟纵目】 + 解锁真灵配方【烛阴真身】 + 触发主线登神结局 & 开启隐藏终极 Boss `chaos`

### 4.3 `godot/core/world_state.gd`（`class_name ShanhaiWorldState`）核心接口
```gdscript
static func create_new(slot_idx: int, seed_val: int, starter_bloodline: String = "bronze") -> Dictionary
static func perm_cap_for_realm(realm: int) -> Vector2i # x=atk cap, y=shd cap
static func clamp_slot_growth(world: Dictionary) -> void
static func transfer_slot_essence(world: Dictionary, axis_idx: int, slot_idx: int, new_part_id: String, cost: int) -> bool
static func apply_defeat_penalty_a(world: Dictionary) -> Dictionary # 返回 {town_id, pos, lost_gold, injury_days}
static func relic_slot_limit(realm: int) -> int # 3 + clampi(realm - 1, 0, 5) -> 3..8
static func can_traverse_tile(world: Dictionary, terrain: String, region_runtime: Dictionary) -> Dictionary # {ok: bool, days: int, reason: String}
static func can_intimidate_enemy(world: Dictionary, entity: Dictionary) -> bool # realmTier >= entity.realm + 2
static func advance_days(world: Dictionary, days: int) -> Array # 返回触发的节气/过月/天气事件日志
```

兽阶 1–7 的单槽永久攻盾上限依次为 `(6,4)、(12,8)、(20,14)、(30,22)、(42,32)、(56,44)、(72,60)`，法宝槽为 `3、4、5、6、7、8、8`。灵髓传承完整保留永久攻盾、倍率、附魔和神性分支，清空原部位进化进度。方案 A 遁归时气运恢复到伤势上限。

每槽的 `divineBranches` 按阶保存，每阶最多一支，同阶须确认覆盖。`divineBranchId`、`divineTier`、`divineSourceBoss` 记录最近一次选择，`divineAttackBonus`、`divineShieldBonus`、`divineMultBonus` 汇总各阶加成。战斗桥只在战斗副本中叠加神性，战后先分离神性，再裁剪常规成长。

### 4.4 `godot/core/battle_bridge.gd`（`class_name ShanhaiBattleBridge`）核心接口
```gdscript
static func pack_battle_payload(world: Dictionary, encounter: Dictionary) -> Dictionary
# encounter = {kind: "wild"|"elite"|"boss"|"spar"|"quest", entity_id, enemy_id, region_id, env_mods, ally_npc_id}
# 输出标准 SceneRouter payload: {return_mode: "overworld", encounter, world_slot, battle, journey_compat}

static func apply_battle_result(world: Dictionary, battle_state: Dictionary, encounter: Dictionary, won: bool) -> Dictionary
# 1. spar(NPC切磋): 零伤亡零扣币，按胜负增加好感，每位异兽当月首胜赠部位拓片或符牌，不耗助战
# 2. won(实战胜利): 回写 hp, reels(经 perm_cap_for_realm 裁剪), spirits, customSpecies; 发放妖丹/悟点/掉落; 推进悬赏/支线; 若为首杀镇域Boss则设置 pending_boss_ascension
# 3. lost(实战战败): 调用 ShanhaiWorldState.apply_defeat_penalty_a(world)，不清空任何构筑与探图进度
```

---

## 5. 分阶段开发工单（MILESTONES M0 ～ M7）

---

### Milestone 0：底座搭建、存档隔离与核心战斗桥接

#### `T0.1` 标题界面与老模式共存路由
- **修改**：`godot/scenes/title/title_screen.gd`
- **要求**：
  - 将顶部主按钮改为【大荒游历 · 开放世界】（点击打开 3 存档槽选择弹窗：新建游历 / 继续游历 / 删除存档，新建时可选初始凡兽机匣与随机种子）；
  - 将原【继续上局（四卷）/ 山海游历·经典四卷 / 问道三十六关 / 无尽天梯 / 每日残卷 / 三关试炼】整齐收纳于次级“古卷别录”区，全部功能原样可用。
- **验收**：手动/脚本启动 `title_screen.tscn` 无报错，所有老模式按钮跳转正常。

#### `T0.2` 独立开放世界存档与 `DataDB` 扩展
- **修改**：`godot/core/save_manager.gd`、`godot/core/data_db.gd`
- **新增**：先创建 6 个结构完整的基础 JSON 文件（`godot/data/world_regions.json`, `world_quests.json`, `world_npcs.json`, `world_towns.json`, `boss_ascensions.json`, `stack_atlases.json`）
- **要求**：
  - `SaveManager` 增加 `load_world_slot(slot: int) -> Dictionary`、`save_world_slot(slot: int, data: Dictionary) -> bool`、`delete_world_slot(slot: int)`、`list_world_slots() -> Array`（路径 `user://shanhai_world_slot_%d.json`，写入前原子写 `.tmp` 再替换）；
  - `SaveManager.begin_test()` 清空内存态 `active_world` 缓存且 `test_no_save` 模式下禁止写盘；
  - `DataDB.ensure_loaded()` 加载上述 6 个新表，并提供安全默认值。
- **验收**：`run_golden.tscn` 与 `depth_checks.tscn` 全绿。

#### `T0.3` `ShanhaiWorldState` 与 `ShanhaiRoots` 第 4 脉扩展
- **新增**：`godot/core/world_state.gd`
- **修改**：`godot/core/roots.gd`
- **要求**：
  - 实现 4.3 节全部静态方法，包括凡胎低阶幼兽初始构建（3 轴解封 `head/body/tail`，`wing/aura` 为 `unlocked = false`）、兽阶 1~7 永久成长上限封顶、灵髓传承、法宝 3~8 槽穿戴、战败方案 A（最近城镇遁回 + 扣 15% 妖丹 + 5 日伤势）；
  - `roots.gd` 新增第 4 脉 `游历` 5 节点：`keen_eye`(明眸:视野+1/+2)、`wind_step`(缩地:步耗与传送折扣)、`geomancy`(堪舆通灵:扫描范围+爆率)、`fortune_coin`(八方来财:妖丹+25%/砍价)、`kin_charm`(万灵亲和:NPC好感与吉运)；兼容原 3 脉 15 节点无损运行。
- **验收**：新建 `godot/tests/world_core_test.gd`（headless 场景）断言开局、封顶、灵髓传承、方案 A 战败、游历天赋全部通过。

#### `T0.4` `ShanhaiBattleBridge` 与 `BattleScene` 回流钩子
- **新增**：`godot/core/battle_bridge.gd`
- **修改**：`godot/scenes/battle/battle_scene.gd`
- **要求**：
  - 在 `BattleScene._ready()` 检测 `payload.get("return_mode", "") == "overworld"`，保存 `_overworld_ctx`；
  - 在 `BattleScene._open_result_modal(won)` 中，若 `_overworld_ctx` 非空，将主按钮替换为【收卷归途 · 回到大荒】（胜利）或【元神遁归 · 返城休整】（战败），点击调用 `ShanhaiBattleBridge.apply_battle_result()`、自动存档并切回 `overworld_scene.tscn`（M0 阶段若大地图场景尚未完工则回退打印结算并切回标题测试入口）；
  - 兼容 `spar`（切磋模式）：胜负后均显示【切磋收手 · 互道珍重】，不扣血不扣币。
- **验收**：
  ```sh
  godot --headless --path godot res://tests/run_golden.tscn
  godot --headless --path godot res://tests/depth_checks.tscn -- --no-save
  godot --headless --path godot res://tests/world_core_test.tscn -- --no-save
  ```

---

### Milestone 1：Sprite Stacking 伪 3D 水墨大地图引擎

#### `T1.1` 离线 Sprite Stacking 切片烘焙管线
- **新增**：`scripts/build_stack_atlases.py`、`scripts/build_v3_art.py`
- **产物**：`godot/assets/overworld/stacks/{region}_atlas.png`（至少先生成全部 7 域可用水墨堆叠图集，并在 M5/M6 持续精细化）+ `godot/data/stack_atlases.json`
- **要求**：
  - 遵循 3.5 节规范，为 7 域生成严格符合《雾山五行》矿彩色盘的 `2048×2048` 堆叠切片图集（含 4px Padding 与最末列单帧 2.5D 烘焙图）；
  - `scripts/build_v3_art.py` 同步生成当前缺失的 `kuiniu_boss.webp`、`yinglong_boss.webp`（基于 `spirits/yinglong.webp` 水墨重绘朝左威压版）及 7 件古神部位纹理，确保所有路径即刻可用且可由人工立绘无痛替换。
- **验收**：执行脚本 0 报错；校验全部图集尺寸、UV 越界与非空像素比例。

#### `T1.2` 水墨堆叠、流动水域与战争迷雾 Shader
- **新增**：
  - `godot/shaders/overworld_sprite_stack.gdshader`
  - `godot/shaders/overworld_fog_mask.gdshader`
  - `godot/shaders/overworld_water_ink.gdshader`
- **要求**：
  - `overworld_sprite_stack.gdshader` 实现 3.3 节 `INSTANCE_CUSTOM` 布局、冷松烟靛底层 AO、宣纸微噪、顶层暖光与 `t^2` 风浪；**禁止每层黑边**；
  - `overworld_fog_mask.gdshader` 采样 `48×48` 遮罩纹理与多倍频 FBM 墨云，实现黑墨云海/已探淡墨/当前清晰三态平滑过渡；
  - `overworld_water_ink.gdshader` 支持参数切换河流/东海波涛/毒沼气泡/赤水岩浆-玄冰双态。
- **验收**：将 3 个新 Shader 加入 `depth_checks.gd` 编译与 Uniform 校验名单并通过 headless 检查。

#### `T1.3` `WorldGenerator` 48×48 确定性大地图生成器
- **新增**：`godot/core/world_generator.gd`
- **要求**：
  - 输入 `(seed, region_def)`，采用 `ShanhaiRng` 确定性生成 `48×48` 地形矩阵（`plain / forest / hill / mountain / water / hazard / road / town / boss_zone`）、高程层、城镇、路标、传送碑、Boss 祭坛、10~15 宝箱/灵泉/古碑、初始明雷野怪与隐藏洞府坐标；
  - 内置 BFS 连通性校验：确保出生点/界门 → 主城 → 支线点 → Boss 巢穴 100% 连通，否则自动开凿山道。
- **验收**：编写测试连续跑 100 个种子 × 7 域 = 700 张地图，连通率 100%，生成耗时 p95 < 15 ms，单图 < 80 ms。

#### `T1.4` `StackWorldRenderer` + 可旋相机 + `OverworldScene` 框架
- **新增**：`godot/scenes/overworld/stack_world_renderer.gd`、`godot/scenes/overworld/overworld_scene.tscn`、`godot/scenes/overworld/overworld_scene.gd`
- **要求**：
  - 实现 3.1~3.4 节全部规格：`6×6` Chunk 视锥剔除、`MultiMeshInstance2D` 批渲染、`Q/E` 及右键 360° 平滑旋转 + 滚轮缩放相机、接入独立的 `OverworldQualityGovernor` 四档降级与恢复；
  - 顶部精简水墨 HUD（当前域/节气年月日、兽阶、气运条、妖丹、悟点、按钮：堪舆 `K` / 全图传送 `M` / 造化轮配装 `B` / 山海志 `J` / 设置 `Esc`）。
- **验收**：新建 `godot/tests/stack_bench.gd` 验证满地物地图 360° 旋转零报错、Draw Call ≤ 120、`MEDIUM/HIGH` 达标。

#### `T1.5` 玩家大地图异兽（`PlayerOverworldBeast`）与水墨迷雾（`InkFogMap`）
- **新增**：`godot/scenes/overworld/player_overworld_beast.gd`、`godot/scenes/overworld/ink_fog_map.gd`
- **要求**：
  - 实现点击格 A* 寻路（宣纸墨点路径预览 + 预计耗时提示）与 `WASD` 连续移动；
  - 通过 `set_overworld_mode` 和 `set_overworld_lineup` 挂载轻量化缩略 `BeastRig`（实时显示当前主异兽/真灵外形）+ 3 层 Sprite Stack 踏云底座 + 接地影；
  - `InkFogMap` 维护 48×48 探索遮罩纹理、移动实时刷亮半径 `R`、实现快捷键 `K` “堪舆”罗盘波纹扫描周围 8 格显形隐箱/秘境/灵泉。
- **验收**：移动驱散迷雾、堪舆挖出隐箱、存读档迷雾位图 RLE 压缩还原 100% 一致。

M1 追加验收命令如下。无图形设备时基准仅验证 CPU 路径与分带数量，实际绘制调用和帧时使用图形模式采集。

```sh
godot --headless --path godot res://tests/overworld_m1_test.tscn -- --no-save
godot --headless --path godot res://tests/stack_bench.tscn -- --no-save
godot --path godot --resolution 1920x1080 --disable-vsync res://tests/stack_bench.tscn -- --no-save --shots
```

---

### Milestone 2：城镇 8 大设施、全维度经济养成与传送阵网络

交易、掉落与存档由 `ShanhaiWorldEconomy` 统一处理，价格和区域掉落池见 `godot/data/world_economy.json`。在城镇按 `F` 或点击入口办理业务，野外按 `B` 调整配装、按 `M` 选择灵枢。

- 普通、精英、首领实战分别发放 1、2、5 悟点，妖丹倍率为 1、2、3。普通战有 25% 概率掉落一件部位或符牌，精英必掉一件珍品。威压驱散只取该明雷妖丹的 40%，不发悟点与物品，也不计入任务。
- 势力、命星与 NPC 折扣乘算，成交价向上取整，最低为原价的 50% 且不少于一丹。回收按原价 35% 向下取整。
- 拍卖按城镇和季度锁定。合卷保留拍次与领价，提前结算或离开拍卖月时落槌。寄售品从行囊移入托管，成交扣一成佣金，流拍原物退回。灵泉复活点记录在 `litTowns`，传送资格记录在 `litWaypoints`。

#### `T2.1` 明雷野怪/实体交互层与战利品掉落器
- **新增**：`godot/scenes/overworld/map_entity_layer.gd`
- **要求**：
  - 渲染并管理大地图全部动态与交互实体（明雷凡兽/精英巡逻 AI、宝箱、灵泉、古碑、路标、奇遇点、传送石碑、城镇入口、界门、Boss 祭坛）；
  - 接近低 2 境以上明雷野怪时弹出快捷操作：【威压驱散（直领 40% 妖丹免进战）】/【切入造化轮实战】；
  - 实现按区域与敌阶分档的妖丹、悟点、部位、符牌与灵材掉落器。
- **验收**：触碰明雷正确进入 `BattleScene`，战后回图野怪清除、掉落入账；宝箱/灵泉/古碑交互一次后持久化记录。

#### `T2.2` 城镇商业与休整设施（听闻阁 / 坊市 / 鬼市 / 客栈）
- **新增**：`godot/scenes/overworld/town_panel.gd`、`godot/data/world_towns.json`
- **要求**：
  - 复用 `InkTheme`、`InkPartTile`、`InkCardWidget` 搭建统一水墨城镇界面（左侧建筑标签页，右侧操作面板）；
  - **听闻阁**：接取/提交 3 条本域随机悬赏、花妖丹打听宝箱/秘境/Boss弱点/NPC坐标（在大地图标朱砂印记）、饮灵酒获未来 3 战 Buff；
  - **坊市 / 鬼市**：买卖部位、法宝、补血药、探灵罗盘、避瘴符与鬼市盲盒（受域别解锁与 NPC 折扣影响）；
  - **灵泉客栈**：花少量妖丹回满气运并立刻清除 `injuryDaysLeft` 伤势，支持静修推进 1/5/15 日。
- **验收**：城镇各分页无 UI 溢出，买卖、打听标点、消伤势、静修过日全部落盘生效。

#### `T2.3` 城镇构筑升级设施（天工铸炉 / 藏符阁 / 女娲造物坛 / 观星台）
- **修改**：`godot/scenes/overworld/town_panel.gd`、`godot/scenes/ui/roots_scene.gd`
- **要求**：
  - **天工铸炉**：花妖丹锻骨加槽位永久攻/盾（显示当前兽阶封顶上限）、镶嵌附魔（解锁双附魔后支持双印）、**法宝升星（★1→★3）**与佩戴槽位（3~8槽）自由装配、分解多余部位换妖丹；
  - **藏符阁**：购牌、花妖丹淬炼 `+` 牌、删牌（最低保留 6 张）；
  - **女娲造物坛**：花妖丹推进指定部位进化条、凿槽（每轴最低 3 槽）、拖拽重排同轴槽位顺序、灵髓传承换件、切换机匣；
  - **观星台（命星盘）**：花悟点 + 妖丹点亮与升级 4 脉天赋（Lv.1→Lv.3），支持花妖丹重置洗点。
- **验收**：四类消费升级后立即切入战斗验证所有数值/附魔/法宝星级/淬炼牌/命星均 100% 生效。

#### `T2.4` 主城山海拍卖行与全图传送阵网络（山海灵枢）
- **新增**：`godot/scenes/overworld/world_atlas_overlay.gd`、`godot/scenes/overworld/auction_modal.gd`
- **要求**：
  - **拍卖行**：每逢 3/6/9/12 月在已解锁主城开放，列出 5 件稀世拍品，与 2~3 名随机在城异兽 NPC 轮番喊价竞拍；支持寄售自身珍稀部位/法宝；
  - **七域全图与传送阵**：按 `M` 打开七域水墨总卷轴，显示已探索区域缩略图、任务标记与所有已点亮传送阵；点击瞬移按同域/跨域收取妖丹，**严格消耗 0 天**。
- **验收**：拍卖竞价扣款/流拍/寄售正常；同域与跨域传送 0 天耗且落地于传送阵旁合法格。

M2 追加验收命令如下。图形模式将铸炉、拍卖行和七域卷轴保存到 `/tmp/godot_home/m2-*.png`。

```sh
godot --headless --path godot res://tests/overworld_m2_test.tscn -- --no-save
godot --path godot --resolution 1920x1080 --disable-vsync res://tests/overworld_m2_test.tscn -- --no-save --shots
```

---

### Milestone 3：第一域【太山疫野】× Boss【蜚】垂直切片 MVP

#### `T3.1` Boss【蜚】双阶段升格与演出接入
- **修改**：`godot/data/enemies.json`、`godot/core/bosses.gd`、`godot/scenes/battle/boss_drama.gd`、`godot/scenes/battle/boss_mechanic_fx.gd`
- **要求**：
  - 新增 `fei_boss`（580 HP）：一阶“行水则竭”未水克压制护盾 30% 并向躯轴塞腐骨；半血转二阶“天下大疫”每回合随机污染 1 未锁槽位并触发转阶段诗词演出；
  - 读取 `encounter.env_mods.purified_springs`。净泉 0、1、2、3 处时，开局护体为 72、48、24、0，二阶分别每 1、2、3、4 回合施疫一次。首阶段过量伤害止于 290 气血。
  - 经典 `enemyOrder` 和 `partOrder` 保持原顺序，开放世界另用 `worldEnemyOrder` 和 `worldBossPartIds`。M3 只开放蜚的正式授印，其余祭坛虚影可无损切磋。
- **验收**：`fei_boss` 一二阶段规则、台词、特效与支线削弱联动实测通过；`run_golden.tscn` 保持全绿。

#### `T3.2` Boss 首杀专属面板（古神部位 + 神性蜕变）
- **新增**：`godot/scenes/overworld/boss_ascension_modal.gd`
- **修改**：`godot/data/parts.json`、`godot/data/boss_ascensions.json`
- **要求**：
  - 录入全部 7 件 Boss 古神部位基础定义（`feiHead`, `qiongqiHide`, `taotieMaw`, `kuiniuDrum`, `xiangliuCrown`, `yinglongWing`, `zhulongEye`）及对应战斗词条；
  - 首次击败任意镇域 Boss 返回大地图时自动弹出【古神降伏 · 造化蜕变】专属水墨金印面板：自动颁发该域镇域妖印与古神部位（可立即装配或存入行囊），并引导玩家对指定轴位的一件已有部位免费执行**神性蜕变**（二选一分支），随后晋升兽阶、解锁对应全局权限并开启下一域界门。
  - 胜利时先保存 `pending_boss_ascension`，读档自动续领。确认后由城镇交易模块一次写入全部奖励并清除待领标记。太山白首落定时，其他可用轴每停在一处废槽或腐骨，追加 24 点穿盾伤害。
- **验收**：击败 `fei_boss` 完整走通古神部位入轮、躯轴蜕变、兽阶升至 2、铸炉附魔解锁、第二域界门开启。

#### `T3.3` 《山海志》任务追踪器与史诗支线《太山净泉录》
- **新增**：`godot/core/world_quest.gd`、`godot/scenes/overworld/quest_log_panel.gd`
- **要求**：
  - 实装主线七境指引与支线引擎，支持在大地图高亮目标方位；
  - 完整实装第一域史诗支线《太山净泉录》：营地结识幼年夫诸 → 循线索净化三处枯泉（含守护疫兽战）→ 实时触发地图回调：将周边疫瘴格转为清净平地、枯木切片替换为青木、削弱 `fei_boss`、夫诸入驻避疫营；
  - 完成第一域全流程端到端 MVP 测试。
- **验收**：新档从 0 完整通关太山疫野，保存/重载后地形改造、任务与 Boss 状态全部持久化。

在避疫营听闻阁接取委托，按 `J` 定位枯泉，抵近后按 `K` 堪舆并击败守泉蛊雕。区域以 `purifiedSprings` 独立记录净化的灵泉 ID。`apply_region_mutations` 在生成后叠加各泉半径 4 格的变化，刷新地表、树木所在深度带和 A* 权重。三泉尽净后，夫诸定居并赠鹿首与聚灵诀。

M3 测试以 `sky` 机匣和种子 `218` 实战通关。图形模式把山海志、蜚转阶段和受印面板保存到 `/tmp/godot_home/m3-*.png`。

```sh
godot --headless --path godot res://tests/overworld_m3_test.tscn -- --no-save
godot --path godot --resolution 1920x1080 --disable-vsync res://tests/overworld_m3_test.tscn -- --no-save --shots
```

---

### Milestone 4：节气过月演化、活着的异兽 NPC 与奇遇支线引擎

#### `T4.1` 山海节气历、月报与山海传书

- `ShanhaiWorldState.advance_days()` 跨月时调用 `godot/core/world_sim.gd`。按序结清上季拍卖与到期异闻，翻月，重生各域已清除的明雷凡兽和精英，在当前域刷新 2–3 处异闻，推进七域异兽行程与交往，最后寄出 1–2 封传书并归档月报。整次推进成功后自动存档。
- `world.simulation` 保存 `lastMonthKey`、`activeEvents`、`npcStates`、`letters` 和 `monthlyReports`。随机流由世界种子、绝对月份和稳定 ID 分别派生。重生沿用原实体 ID，避让占用格和主城，按改造后的地形检查通行。永久清除项保持原状。
- 步行或静修跨月自动展开月报。按 `L` 或在 `J` 山海志中重开 `world_mail_panel.gd`，可定位兽潮、天降灵石、鬼市夜开、异宝现世，查阅季度拍卖提醒，领取赠礼、赴约切磋或接求助悬赏。保留 12 期月报和 36 封普通已读信，未读信与未领取附件另存。
- 验收覆盖一次推进 1080 日、36 次推进 30 日与逐日推进并反复读档三种方式，比较整份存档，并检查七域占位和跨季结算顺序。

#### `T4.2` 24 位具名异兽与五大社交指令

- `godot/data/world_npcs.json` 按 4/4/4/3/3/3/3 分布，配置故乡、驻地、性格、偏好、三轴部位、机匣、牌库、周期和结义祝福。`godot/core/world_npc.gd` 管理互动，`npcStates` 保存当前位置与定居点。沿用 M3 夫诸定居记录。
- 在野外交互，或到驻地听闻阁点【山海故交】打开 `npc_interact_modal.gd`。交易由 `ShanhaiWorldEconomy` 统一提交。每月初谈获情报，赠礼或易物共限 3 次，请教限 1 次。切磋可重复，胜负均不损气运、妖丹或构筑，每月首胜有礼。
- 好感 60 可结义，90 强化。实战前可预览并选择至多一位故交，战斗桥注入祝福，胜负结算时扣一次，每位每月两次。切磋不消耗。

#### `T4.3` 22 个奇遇、44 个选项与跨图因果

- `godot/data/world_events.json` 将稳定 ID、域与地形条件映射到原 `journey.json` 的 14 个普通奇遇、夸父/精卫/神农/后羿四条后续及四份鬼市血契。`godot/core/world_event.gd` 结算选择，`event_modal.gd` 展示选择与代价。`eventHistory` 防重复，`causality` 记录从前因到目标域显形、结清的过程。
- 血契按 `trade` 分派。断钉仅为所选单槽补双印，每回合少一钉，铸炉双印仍锁定。血祭保留同轴最强三槽，各加永久倍率 0.35，开战扣 8 气运且至少留 1。借寿扣 15 气运上限，低于 30 拒绝立契。熔宝列明随身及行囊普通法宝与星级，按总星数增幅，排除寄售托管品。
- 验收遍历所有选项，检查每项收益、代价、拒绝与回滚。图形模式额外保存三张实机截图至 `/tmp/godot_home/m4-*.png`。

```sh
godot --headless --path godot res://tests/overworld_m4_test.tscn -- --no-save
godot --path godot --resolution 1920x1080 --disable-vsync res://tests/overworld_m4_test.tscn -- --no-save --shots
```

---

### Milestone 5：第 2~4 域完整内容实装（穷奇 / 狍鸮 / 夔牛）

三域均在主城【听闻阁 → 本域奇案】接卷，按 J 定位。地形与任务点由 `world_regions.gd` 在原生成器完成后叠加，`regional_quest.gd` 通过 `ShanhaiWorldEconomy` 提交进度。开放世界首领独立注册在 `worldEnemyOrder`。三个半血门槛分别为 460、825、1200，预览和实战共用同一份结算规则。

#### `T5.1` 第二域【邽山恶风谷】× Boss【穷奇】
- **修改/完善**：`world_regions.json`, `world_quests.json`, `enemies.json`, `bosses.gd`, `stack_atlases.json`
- **要求**：实装逆风走廊步耗机制、善恶祭坛抉择与支线《善恶残碑案》、强化 `qiongqi_boss`（920 HP + 二阶“逆风折翼”吹移未锁轴）、实装 `qiongqiHide` 与首轴神性蜕变、解锁鬼市与主城拍卖行。
- `edge_cost(from, to, world, runtime)` 按世界方向计算逆风多 2 日、侧风多 1 日、顺风无加耗。逆风关接卷后读两处残碑，前往善恶祭坛定案。`verdict` 与 `karma` 写入区域存档，护民享八折、穷奇开场盾 +40，纵盗享九五折、己方开场盾 +40。成交价保留五折下限。
- 二阶每两回合顺移已解封且未锁的轮轴。逆风猬躯入躯，首轴受印，首杀开启鬼市、季度拍卖与钩吾界门。
- **验收**：逆风/顺风步耗、善恶联动城镇折扣、穷奇战与首杀解锁全通。

#### `T5.2` 第三域【钩吾玉涧】× Boss【狍鸮（饕餮）】+ 解封第 4 轴·翼轴
- **修改/完善**：`world_regions.json`, `world_quests.json`, `enemies.json`, `boss_ascensions.json`, `stack_atlases.json`
- **要求**：实装苍玉矿脉高产与饥妖伏击机制、支线《无面古匠的铜齿》、接入 2.5D 饕餮吞槽 Boss 战（`taotie_boss`, 1650 HP）、实装 `taotieMaw` 与尾轴蜕变，**首次永久解封第 4 轴 `wing`** 并赋予大地图越浅崖能力。
- 苍玉集接卷，铜齿矿脉必遇饥妖。每脉每月产 3 枚苍玉，`veins[id]` 按月记录余矿、种子和伏击状态。战败可重试，胜利时统一提交矿产、铜齿和战利品。
- 连锁同槽两回触发吞槽，累计伤害 250 归还。二阶吞掉本回合盾量并将一半转为重击。腋目贪口入首，尾轴受印，首杀解封翼轴与流波界门。
- **验收**：击败 `taotie_boss` 后 4 轴永久写入存档并在后续所有战斗与大地图生效。

#### `T5.3` 第四域【东海流波山】× 全新 Boss【夔牛】+ 双附魔解锁
- **修改/完善**：`world_regions.json`, `world_quests.json`, `enemies.json`, `bosses.gd`, `boss_drama.gd`, `stack_atlases.json`
- **要求**：
  - 实装**潮汐涨落周期**（按日历每 5 日退潮/涨潮切换沙洲可通行性；若涨潮瞬间玩家在沙洲上，自动触发“御气遁岸”弹回最近陆地格防止卡死）；
  - 实装支线《精卫填海·东海露脊》（收集五色石后在大地图真实生成跨海石桥永久通行）；
  - 全新实装 `kuiniu_boss`（2400 HP，一阶“出入风雨”奇盾偶雷可锁翼挡雷，二阶“苍皮战鼓”靠相生/真灵破鼓眩晕）、古神部位 `kuiniuDrum` 与翼轴蜕变，解锁铸炉**双附魔**。
- 听雷港接卷。五色石集齐后只在 `bridgeTiles` 对应的九格铺桥。按 J 可定位西岸。旧缘 `east_ridge` 额外赠东海灵石。潮汐由绝对日推导，涨潮遁岸不耗时日，取消旧路径，传送与读档同样校验落点。
- 一阶奇数回合蓄盾 96，偶数回合追雷 36。二阶三鼓加击 72，相生消一层，上古或自创真灵清鼓并震慑一回合。流波雷足入尾，附加护盾六成的穿盾雷伤，翼轴受印。铸炉与断钉血契共用每槽两印上限。
- **验收**：潮汐切换与防卡死遁岸、精卫造桥持久化、夔牛双阶段与双附魔工艺全部通过测试。

M5 额外验证真实转轮、三域受印面板与跨域 JSON 读档。图形模式将钩吾矿脉、精卫石桥和苍皮战鼓保存到 `/tmp/godot_home/m5-*.png`。

```sh
godot --headless --path godot res://tests/overworld_m5_test.tscn -- --no-save
godot --path godot --resolution 1920x1080 --disable-vsync res://tests/overworld_m5_test.tscn -- --no-save --shots
```

---

### Milestone 6：第 5~7 域完整内容实装（相柳 / 应龙 / 烛龙）与终局

#### `T6.1` 第五域【九山毒泽】× Boss【相柳】+ 解封第 5 轴·天象轴
- **修改/完善**：`world_regions.json`, `world_quests.json`, `enemies.json`, `bosses.gd`, `boss_drama.gd`, `stack_atlases.json`
- **要求**：
  - 在九山外围生成 9 处分首祭坛，每封印 1 处实时驱散局部毒泽并使 `xiangliu_boss` 开局叠毒层数 `-1`，配合支线《大禹九台镇毒阵》；
  - 将相柳升格为完整九首三态 Boss（`xiangliu_boss`, 3400 HP，毒/洪/啮三态轮转 + 2267 / 1134 血线截断，每断三首触发沸泽反伤）；
  - 仅保存 `sealedHeads` 祭坛 ID，读取时重建半径 4 格的驱毒区域并集。开战初毒为剩余未封祭坛数；
  - 实装 `xiangliuCrown` 与任一已解封轴的二阶神性蜕变，一、二阶分支共存。首胜受印后永久解封第 5 轴 `aura`，升至兽阶 6 并开启凶犁界门。
- **验收**：九峰封印进度持久化联动大地图与相柳战斗，五轴完全体进战结算无异常。

#### `T6.2` 第六域【凶犁南极丘】× 全新 Boss【应龙】+ 御空通行
- **修改/完善**：`world_regions.json`, `world_quests.json`, `enemies.json`, `bosses.gd`, `boss_drama.gd`, `stack_atlases.json`
- **要求**：
  - 实装**每 10 日切换的大旱/甘霖双天象周期**（实时驱动 Shader 色调、天气粒子、火水地脉修正与隐泉显隐）及支线《夸父邓林与蚩尤遗戟》（含战魂刑天支线切磋）；
  - 全新实装 `yinglong_boss`（4800 HP，2400 HP 转阶段。战前快照天象，战中水木相生或锁象祈雨可强切霆雨并制造一回合双克破绽，战魂刑天切磋首胜的控天符印可在开战触发，不回写日历）；
  - 实装 `yinglongWing` 与天象轴蜕变，解锁 **御空腾云**。普通地形每格 1 日，可越山、水、赤水。界门、天象机关与陆生野怪的通行条件照旧。
- **验收**：旱涝切换、应龙双态切换与苍翼御空全地形通行验证通过。

#### `T6.3` 第七域【章尾赤溟山】× 终极 Boss【烛龙】+ 登神结局 & 隐藏【浑沌】
- **修改/完善**：`world_regions.json`, `world_quests.json`, `enemies.json`, `bosses.gd`, `recipes.json`, `stack_atlases.json`
- **要求**：
  - 章尾昼夏与夜冬每 10 日切换。支线《赤水冰桥与不周残碑》中的神龛、残碑及主峰冰锁仅永夜可用，解锁主峰后昼夜均可挑战烛龙；
  - 永夜独立生成 `iceBridgeTiles`。天明冰消，非御空玩家在桥上时自动取消寻路，用 BFS 就近遁岸，耗时 0 日，气运扣 5 并保底 1。御空玩家可以悬停，免遁岸和扣血；
  - 强化 `zhulong_boss`（M6 基线 6800 HP、4534 / 2267 血线截断，M7 同种子调校值为 27000 HP、18000 / 9000，仅实战提交成功的转轮事件推进昼夜，预览与模拟保持纯读取、二阶叠加“吹冬呼夏”冻槽与过载滑齿、三阶“烛照九阴”终局演出）；
  - 赤溟纵目 `zhulongEye` 落定后可按 V 切换昼攻与夜守。独立的 `worldRecipeOrder` 仅在受印后开放五轴【烛阴真身】，保留经典 10 配方、23 敌与 95 部位目录；
  - 受印后存档保留 `pendingEnding`、`chaosUnlocked`。续游后按 J 可重阅长卷，天劫 1 至 12 重分别记录祭坛挑战，每重每域仅结算一次重战，保留图鉴和首杀印记；
  - 击败烛龙播放主线登神水墨长卷结局（可继续留在大荒游历），并解锁大荒极境隐藏终极挑战【浑沌】（复用现有 `chaos` 三阶段 Boss）与天劫重游。
- **验收**：赤水冰桥防卡死、烛龙三阶段、主线结局与浑沌隐藏战全线通关。

M6 测试从持有四枚镇域印的兽阶 5 构筑出发，验证三域任务、真实战斗指令、受印读档、浑沌与天劫重游。图形模式输出 `/tmp/godot_home/m6-{yinglong,ice,ending}.png`。

```sh
godot --headless --path godot res://tests/overworld_m6_test.tscn -- --no-save
godot --path godot --resolution 1920x1080 --disable-vsync res://tests/overworld_m6_test.tscn -- --no-save --shots
```

---

### Milestone 7　长线仿真、性能基准、视听打磨与 Windows 单文件发布

[3.0.0 发布验收报告](M7_RELEASE_QA.md) 收录同种子调优前后数据、[112 组 GPU 实测](M7_STACK_BENCH.csv)、存档与成包复核步骤。macOS 使用本地 Godot 运行工程。

#### `T7.1` 七域长线数值与经济平衡模拟测试
- **新增**：`godot/tests/world_sim_test.gd` & `.tscn`
- **要求**：无头模拟 3 种玩家流派（保守刷怪流 / 主线速通流 / 奇遇探索流）走完 7 域，输出各域平均妖丹收支、槽位成长曲线、7 大 Boss 胜率与回合数；先测基线，再仅对开放世界专属表和 Boss 条目调优，使用相同 100 种子复跑，并抽测天劫 1、6、12 重。
- **验收**：`godot --headless --path godot res://tests/world_sim_test.tscn -- --no-save` 退出码 `0`。

#### `T7.2` Sprite Stacking 性能基准压测（`stack_bench.tscn`）
- **新增**：`godot/tests/stack_bench.gd` & `.tscn`
- **要求**：遍历 7 张地图密集镜头 + 360° 连续旋转 + 迷雾 + 天气粒子，记录 `OFF/LOW/MEDIUM/HIGH` 的 p95 帧时、Draw Call 与峰值内存，由 `OverworldQualityGovernor` 管理大地图升降档。每轮跑 7 域 × 4 画质 × 4 场景，并做 10 轮跨域与战斗释放复核。
- **验收**：`MEDIUM` 与 `HIGH` Draw Call ≤ 120、p95 ≤ 16.7ms，跨图切换无显存泄漏。

#### `T7.3` 七域天气粒子、环境音与视听打磨
- **新增**：`godot/scenes/overworld/region_weather.gd`
- **修改**：`godot/presentation/audio_director.gd`
- **要求**：为 7 域接入差异化水墨天气粒子与音频交叉淡入淡出、补全堪舆/传送/突破/拍卖落槌等交互音效。
- **验收**：跨 7 域传送与进出战斗音画切换丝滑、零控制台报错。

#### `T7.4` 全回归验收与发布检查
- **执行**：
  ```sh
  godot --headless --path godot res://tests/run_golden.tscn
  godot --headless --path godot res://tests/depth_checks.tscn -- --no-save
  godot --headless --path godot res://tests/world_core_test.tscn -- --no-save
  for t in overworld_m1_test overworld_m2_test overworld_m3_test overworld_m4_test overworld_m5_test overworld_m6_test
  do
    godot --headless --path godot "res://tests/$t.tscn" -- --no-save || exit 1
  done
  godot --headless --path godot res://tests/world_sim_test.tscn -- --no-save
  godot --path godot --resolution 1920x1080 --disable-vsync res://tests/stack_bench.tscn -- --no-save --runs=1
  godot --headless --path godot --export-release "Windows Desktop" build/windows/山海造化轮.exe
  ```
- **验收**：上述全部脚本退出码 `0`，冷启动/读写档/老模式/七域开放世界主线与隐藏结局全部通过。

---

## 6. Codex 分阶段执行指令模板（复制即用）

建议按以下顺序每次让 Codex 专注吃透 1 个 Milestone（完成后人工或 `codex review` 复核再进下一阶段）：

```sh
# 1. 启动 Milestone 0（底座 + 存档 + 战斗桥接）
codex exec "请完整阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，严格遵守第 1 节铁律，仅实现 Milestone 0（T0.1–T0.4）。完成后运行该阶段全部验收命令，更新文末进度表，并汇报修改文件清单与测试结果。"

# 2. 启动 Milestone 1（Sprite Stacking 伪 3D 水墨地图引擎）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md 第 1、3、5 节，仅实现 Milestone 1（T1.1–T1.5），构建离线切片烘焙脚本、水墨堆叠 Shader、48x48 Chunk+MultiMesh 渲染器、可旋相机、玩家异兽寻路与水墨迷雾堪舆系统。跑通全部验收测试后更新进度表。"

# 3. 启动 Milestone 2（城镇 8 大设施 + 经济养成 + 传送阵）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，仅实现 Milestone 2（T2.1–T2.4），完成后运行全部回归与新测试并更新进度表。"

# 4. 启动 Milestone 3（第一域太山疫野 × Boss 蜚 MVP）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，仅实现 Milestone 3（T3.1–T3.3），交付完整可玩的第一域垂直切片并跑通验收测试。"

# 5. 启动 Milestone 4（节气演化 + 24 异兽 NPC + 奇遇支线）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，仅实现 Milestone 4（T4.1–T4.3），完成后运行全部验收测试并更新进度表。"

# 6. 启动 Milestone 5（第 2~4 域：穷奇 / 狍鸮 / 夔牛）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，仅实现 Milestone 5（T5.1–T5.3），完成后运行全部验收测试并更新进度表。"

# 7. 启动 Milestone 6（第 5~7 域：相柳 / 应龙 / 烛龙 + 终局浑沌）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，仅实现 Milestone 6（T6.1–T6.3），完成后运行全部验收测试并更新进度表。"

# 8. 启动 Milestone 7（长线平衡压测 + 性能基准 + 视听打磨 + 全回归）
codex exec "请阅读 docs/CODEX_TASKBOOK_V3_OPENWORLD.md，仅实现 Milestone 7（T7.1–T7.4），运行全部回归与性能基准，确认全部退出码为 0 后更新进度表。"
```

---

## 7. 里程碑进度跟踪表（由 Codex 逐项维护）

- [x] **M0**：`T0.1` 标题与老模式共存 / `T0.2` 存档与 DataDB / `T0.3` `WorldState` & 游历命星 / `T0.4` `BattleBridge` 双向桥接
- [x] **M1**：`T1.1` 切片烘焙管线 / `T1.2` 水墨堆叠与迷雾 Shader / `T1.3` 48×48 生成器 / `T1.4` `StackWorldRenderer` & 360° 相机 / `T1.5` 玩家异兽寻路与堪舆迷雾
- [x] **M2**：`T2.1` 明雷实体与威压掉落 / `T2.2` 听闻阁·坊市·鬼市·客栈 / `T2.3` 铸炉·藏符阁·造物坛·观星台 / `T2.4` 拍卖行与山海灵枢传送网
- [x] **M3**：`T3.1` Boss【蜚】双阶段 / `T3.2` 首杀古神部位与神性蜕变面板 / `T3.3` 《太山净泉录》支线与第一域 MVP
- [x] **M4**：`T4.1` 节气过月、月报与传书 / `T4.2` 24 异兽 NPC、五大社交与结义助战 / `T4.3` 22 个奇遇、44 个选项与跨图因果
- [x] **M5**：`T5.1` 邽山【穷奇】/ `T5.2` 钩吾【狍鸮】+ 翼轴解封 / `T5.3` 流波山【夔牛】+ 潮汐精卫桥 + 双附魔
- [x] **M6**：`T6.1` 九山【相柳】+ 天象轴解封 / `T6.2` 凶犁【应龙】+ 御空 / `T6.3` 章尾【烛龙】+ 冰桥 + 结局与浑沌
- [x] **M7**：`T7.1` 七域平衡仿真 / `T7.2` Sprite Stacking 性能基准 / `T7.3` 七域天气与音频 / `T7.4` 全回归验收

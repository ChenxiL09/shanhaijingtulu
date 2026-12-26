# 《山海造化轮》Godot v2.2 · M1 + M2 交付报告

2026-12-26　基线 `b3f7bfb`　Godot `4.8.stable.official.6b1d9928d`　[工程任务书](Godot-v2.2玩法体验与视觉立体化工程任务书.md)

**M1、M2 代码与无头校验已完成。** 黄金回放 405 项、深度与交互 4,958 项、场景 53 项全部通过。未启动 Forward+ 窗口，GPU 实际画面与性能留待实机验收。

## 战斗体验

- **破招与选牌**　敌招旗区分零克、单克和双克。悬停查看三行规则、相克环与各轴状态，点击固定，再点或按 Esc 收起。拨云见日展示 ±1 格，升级版再加 ±2 格。偷天换日按可选槽位排列。两者均用 `preview` 和 `project_card` 比较总攻、总盾及差值，标记新真灵、纯血、相生、相克和双克。总攻取 `damage`，扣除敌盾后的伤害另计。
- **听牌与溯源**　听牌仅在换一轴确能成方且池中有可用目标时出现，按配方倍率降序、同倍率按原图谱顺序排列。点击直达高亮配方。合成印章下显示实际部件或五行链，区分百搭代位与嫁接借效。
- **机台与手牌**　槽格和候选块共用宣纸、铜框、原画投影及攻盾印，永久加成计入印内数值，锁魂键居中。手牌采用三层视差、稀有度厚边、待机微倾和反向投影，悬停及拖拽上限为水平 ±12°、垂直 ±9°。满手牌向焦点两侧整体让位，保留原点击矩形。
- **停轮拼装**　首回合首次出兽飞入全部可见部位，后续每次停轮仅飞入变化部位。三连转逐次比较，待全部落位后再播放合成。常速高、中档每轴 0.26 秒，低档 0.19 秒，极速、简约和 Off 约 0.08 秒，点击可加速在途动画。仓库缺少 `assemble_snap.wav`，当前按轴变调复用 `beat_part.wav`。

## M3、M4 接口

| 用途 | 调用约定 |
|---|---|
| M3 机台与挂点 | 轴索引 0–4 依次为首、躯、尾、翼、象（`head/body/tail/wing/aura`）。`SlotMachine.get_reel_window_center_world(i)` 和 `BeastRig.get_part_socket_world(i)` 均返回世界坐标，已考虑投影及画布变换。 |
| M3 飞行与嵌合 | 起飞前调用 `set_part_assembling(i, true)`。`InkVfxCanvas.spawn_part_flight(part_id, reel_world, socket_world, element, duration, on_arrive, follow_socket)` 返回 Tween，末参可省略或传入返回世界坐标的 Callable。到达时调用 `snap_part_in(i)` 解隐藏并回弹。 |
| M3 判定与印章 | `ClashTooltip.bind_flag(flag)` 绑定一次，每次刷新调用 `refresh(state, clash, caption)`。`SynthChoreographer.play_highlight` 与 `summon` 末尾均可传 `trace_text`，前者默认通过 `formation_trace(state, form)` 生成。 |
| 图谱 | `BattleScene.near_recipes(state)` 返回含 `recipeId/name/missingAxis/missingPartNames` 的数组。`CodexScene.recipe_rows(payload)` 接受 `owned_parts` 字典（部件及其父级 ID 映射到 true）和 `focus_recipe`，依次展示听牌焦点、可凑成、差一轴及其余配方。 |
| M4 兽骨 | `InkPartTile.setup(part_id, opts)`，监听无参 `pressed`。默认 260×310，`compact` 为 188×238，无额外 SubViewport。可传 `axis/slot/header_text/interactive/badges/quality`。显示合计时一并传入 `total_atk/total_shd/delta_atk/delta_shd`。 |
| M4 灵牌 | `InkCardWidget.setup(card_id, opts)` 支持 `cost_override/interactive/badge_text/quality`，监听 `card_pressed(card_id)`。每张牌沿用 300×420 采样。调用 `await play_collect_fly(target_global_pos)` 后组件隐藏，奖励入库由调用方处理。高、中、低、Off 的侧厚层数为 3、3、2、0，简约关闭动态视差。 |

## 文件清单

下表路径相对 `godot/`。另新增本报告。

| 变更 | 文件 |
|---|---|
| 新增 3 个脚本及对应的 3 个 `.gd.uid` | `scenes/battle/clash_tooltip.gd`、`scenes/ui/ink_part_tile.gd`、`scenes/ui/ink_card_widget.gd` |
| 修改战斗与图谱 | `scenes/battle/` 下的 `battle_scene.gd`、`hand_fan.gd`、`slot_machine.gd`、`beast_rig.gd`、`ink_vfx_canvas.gd`，以及 `scenes/ui/codex_scene.gd` |
| 修改演出 | `presentation/event_director.gd`、`presentation/fx/synth_choreographer.gd` |
| 修改着色器与参数 | `shaders/card_foil_tilt.gdshader`、`shaders/reel_cylinder.gdshader`、`data/depth_visuals.json` 的 `card` 节 |
| 修改校验 | `tests/depth_checks.gd`、`tests/capture_shots.gd` |

## 隔离复测

在仓库根目录运行以下命令。macOS 的 `user://` 落在临时主目录内，本轮未生成 `shanhai_save.json`。

```sh
D=$(mktemp -d /private/tmp/shanhai-m12.XXXXXXXX)
export HOME="$D/home" CFFIXED_USER_HOME="$D/home"
export XDG_CACHE_HOME="$D/cache" XDG_CONFIG_HOME="$D/config" XDG_DATA_HOME="$D/data"
export XDG_STATE_HOME="$D/state" XDG_RUNTIME_DIR="$D/run"
mkdir -p "$HOME" "$XDG_CACHE_HOME" "$XDG_CONFIG_HOME" "$XDG_DATA_HOME" "$XDG_STATE_HOME" "$XDG_RUNTIME_DIR"
chmod 700 "$XDG_RUNTIME_DIR"
G=/Users/a1234/homebrew/bin/godot
"$G" --headless --path godot --import -- --no-save
"$G" --headless --path godot res://tests/run_golden.tscn -- --no-save
"$G" --headless --path godot res://tests/depth_checks.tscn -- --no-save
"$G" --headless --path godot res://tests/capture_shots.tscn -- --suite=all --no-save
```

| 实测 | 结果 |
|---|---|
| 导入及三组测试 | 四条命令均退出 0，最终日志中 GDScript、Shader 错误均为 0。macOS 有 `get_system_ca_certificates` 诊断，首次导入另有连续互通相机的 Info.plist 提示。 |
| 黄金回放 | 405 项，0 失败。 |
| 深度与交互 | 4,958 项，0 失败，最大坐标误差 0.000076 px。覆盖 12 张牌逐张悬停的边界与相邻热区、点击拖拽、弹窗、预测只读性、跨画布挂点、连续停轮、加速与落位清理。 |
| 全量场景 | 53 项，0 失败。新增 50–54 五个场景，覆盖破招窗、拨云候选、灵牌倾斜、槽格攻盾印和部位飞入。无头模式检查场景与几何断言，不生成 PNG。 |
| 资源与保护文件 | 青铜图集、分层校验通过。625 组首、625 组尾、250 组翼均无新增断开。开工前记录的 160 个核心、回放及原画文件与仓库原有 475 项保护清单分别通过 SHA-256 核对。`git diff --check` 通过。 |

未修改战斗核心、黄金回放、原画及 `builds/`，未提交或推送。

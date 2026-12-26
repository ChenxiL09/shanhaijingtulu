# 《山海造化轮》Godot v2.2 · M3 交付报告

2026-12-27　Godot `4.8.stable.official.6b1d9928d`　基于 `b3f7bfb` 与工作区已有的 [M1 + M2](Godot-v2.2-M1-M2交付报告.md)　[任务书](Godot-v2.2玩法体验与视觉立体化工程任务书.md)

**M3 代码和无头校验已完成。** 覆盖 7 位 Boss 和 5 个机制敌人 ID。未启动 Forward+ 窗口，实机观感、音量与 GPU 性能留给 M5。

## 交付内容

- **诗句与规则**　开场、转阶段、胜利分别读取 `enter`、`shift`、`fall`。保留 `intro`、`phase2`、`open` 兼容读取。斜幅下方显示不超过 26 字的机制铭牌，敌方血条左侧的「机制」可复看规则和当回合提示。点击、触屏、空格或 Esc 可跳过。简约、Off 和极速开场只显示短铭牌，自动检查覆盖 0.6 秒上限。
- **刑天**　跃向首轴、干戚蓄力下劈、两帧黑白冲击、金属碎屑和震屏，随后显示斜裂斧痕、断链、倾斜轴窗及躯轴琥珀 ×2。第 4、8 回合只在实际断首时重播，双克打断不误播。修复牌和到期恢复触发重铸，半血触发震地披甲。工程缺少 `impact_heavy.wav`，目前叠放已有的 `land_heavy` 与 `impact_metal`。
- **帝江**　开场横扫 3–5 轴，结束按各轴 `blinded` 还原。偶数回合用反向漂移的墨雾、残金纹、朱砂「蔽」印和说明条封轮。停位五行经 `blind_elem_hint` 控制边缘 12%–22% 呼吸光，出击后向右上散去。低档减少噪声层数，简约与 Off 保留静态封印。
- **其余敌人**　饕餮按槽位 UID 显示连锁预警、吞槽和归还，穷奇按阵容高亮善恶，陆吾显示律令进度与奉律眩晕。共工翻转流向，烛阴逐次转轮切换太极印和舞台昼夜，混沌显示阶段与已记古方。妖狐按魅惑目标缠轴，蛊雕两种形态及蜚按实际腐骨入池触发污染。

## 文件清单

路径相对 `godot/`，另新增本报告。

| 变更 | 文件 |
|---|---|
| 新增演出编排及引擎 UID | `scenes/battle/boss_mechanic_fx.gd`、`scenes/battle/boss_mechanic_fx.gd.uid` |
| 修改战斗表现 | `scenes/battle/` 下的 `boss_drama.gd`、`battle_scene.gd`、`enemy_rig.gd`、`slot_machine.gd`、`ink_stage.gd` |
| 修改事件、着色器与时长配置 | `presentation/event_director.gd`、`shaders/reel_cylinder.gdshader`、`data/depth_visuals.json` 的 `bossIntro` 节 |
| 扩展校验与取景 | `tests/depth_checks.gd`、`tests/capture_shots.gd` |

## 隔离实测

隔离 `HOME`、`CFFIXED_USER_HOME`、`XDG_*` 和临时目录，确认 macOS 的 Godot 用户目录位于临时主目录，未生成 `shanhai_save.json`。以下四项均以 `godot --headless --path godot` 运行，退出码均为 0。

| 命令后缀 | 结果 |
|---|---|
| `--import -- --no-save` | 导入成功 |
| `res://tests/run_golden.tscn -- --no-save` | 405 项，0 失败 |
| `res://tests/depth_checks.tscn -- --no-save` | 5,312 项，0 失败。含 M3 新增 354 项，最大坐标误差 0.000076 px |
| `res://tests/capture_shots.tscn -- --suite=all --no-save` | 55 个场景，0 失败。无头模式检查场景和几何，不生成 PNG |

最终四份日志中 GDScript 和 Shader 错误均为 0。每次启动仍有 macOS 的 `get_system_ca_certificates` 诊断。青铜图集和分层检查通过，625 组首、625 组尾、250 组翼均无新增断开。开工前记录的 335 个文件和仓库原有 239 项保护清单均通过 SHA-256 核验，`git diff --check` 通过。核心逻辑、黄金回放及运行器、原画与 `builds/` 未改动，未提交或推送。

## M4 与 M5 接口

- **M4**　行旅新战传入 `{"journey": journey}`。首回合 `initial` 状态自动进入开场，图鉴等返回战斗时附带 `skip_intro: true`。奖励与地图可沿用 M1 + M2 的 `InkCardWidget` 和 `InkPartTile`，无需写入演出字段。
- **M5**　`BossDrama.finished` 衔接 `BattleScene.boss_fx.play_intro(enemy_id, state)`。调用 `skip()` 会归位并发出 `finished`。可用 `SlotMachine.set_axis_damaged(axis_idx, damaged, animated)` 检查断轴表现。全量场景已包含 `55_v22_dijiang_blind_ink.png` 和 `56_v22_xingtian_sever_intro.png` 两个取景点。M4 接入 47–49 后需同步更新场景计数，M5 再进行 GPU 截图与目视验收。

# 《山海造化轮》Godot v2.3.0 最终交付报告

2026-12-27　·　Godot `4.8.stable.official.6b1d9928d`　·　基线 `a91b5a1` 和工作区已有的 V1 改动　·　[工程任务书](Godot-v2.3实机反馈优化与F12调试面板工程任务书.md)

**V2 需求 #6、#7 已完成。全量无窗口回归、Windows x64 Release 导出和内嵌 PCK 验证通过。** 本轮未启动 Forward+ 窗口。Vulkan 抓图与 Windows 原生运行仍待宿主机验收。

## 发布包

| 项目 | 实测结果 |
|---|---|
| Windows Desktop Release | [山海造化轮.exe](../../.test/godot-v2.3-final/windows/山海造化轮.exe) · PE32+ GUI x86-64 · 内嵌 PCK |
| 路径 | `.test/godot-v2.3-final/windows/山海造化轮.exe` |
| 大小 | 205,876,288 字节（196.34 MiB） |
| SHA-256 | `a8ff396ae4618b86a8f74f4357ebcc46db7c7d0f6b0cc6f07b4d213ab441311f` |
| 随包许可 | [LICENSES.txt](../../.test/godot-v2.3-final/windows/LICENSES.txt) 与 `godot/LICENSES.txt` 逐字节一致 |
| 版本 | 包内项目实读 `2.3.0`，Windows 预设文件版本及产品版本为 `2.3.0.0`。沿用关闭资源改写和签名的设置，未验证资源管理器的版本显示。 |

**此 Release 开放 F12，普通运行时的调试修改会写入当前存档。** 测试请使用独立存档。按 F12 或点击 × 收起面板。使用 `--no-save` 时快捷键默认停用，自动化用例仅在测试面板时显式启用。

## 文件与行为

| 范围 | 新增或修改 |
|---|---|
| 局外查看 | 修改 `godot/scenes/journey/journey_scene.gd`、`godot/scenes/ui/ink_part_tile.gd`。七页共用牌库、兽骨双按钮。牌库按五列展示，统计稀有度和可淬炼数。兽骨按已解锁轴的可用槽逐枚计数，完整展示附魔与词条，速览复用 V1 配方卡与排序。 |
| 全局调试 | 新增 `godot/scenes/ui/debug_panel.gd` 及 `.uid`，修改 `godot/presentation/scene_router.gd`。唯一常驻调试台位于第 120 层，提供属性与资源、战斗控制、扩轴、十真灵、四卷、23 名敌人与六个局外节点。 |
| 战斗衔接 | 修改 `godot/scenes/battle/` 下的 `battle_scene.gd`、`boss_drama.gd`、`boss_mechanic_fx.gd`。开场期间保留 F12 和面板输入，直达开战复用原演出，无专属动作的敌人使用通用跃击。直接获胜复用正常领奖流程。 |
| 版本与 QA | 修改 `godot/project.godot`、`godot/export_presets.cfg`、`godot/tests/depth_checks.gd`、`godot/tests/capture_shots.gd` 和 `scripts/check-godot-pack.gd`。新增 59、62 取景点，验包同步检查前景 Boss 层和新增界面。新增本报告。 |
| V1 保留项 | `godot/scenes/ui/codex_scene.gd`、`godot/scenes/battle/slot_machine.gd`、`godot/presentation/event_director.gd` 沿用开工前的 V1 改动。 |

局外调节灵气、余转、锁魂钉会带入下一战。重置本回合恢复回合起点快照，若从回合中途的存档恢复，则以读档时的状态为起点。重置调试加攻清零本回攻击和常驻倍率，保留槽位永久加攻。妖狐战装填会锁住魅惑目标轴。敌血设为 1 同时清盾，必要时推进刑天、混沌的阶段或共工的首回合，避免锁血。

## 隔离回归

[完整日志](../../.test/godot-v2.3-final/logs/)　·　[投影检查数据](../../.test/godot-v2.3-final/artifacts/attachments.json)　·　[64 个取景点清单](../../.test/godot-v2.3-final/artifacts/scenes.txt)

隔离 `HOME`、`CFFIXED_USER_HOME`、`TMPDIR` 和 `XDG_*`。实读 `user://` 位于隔离主目录，未生成 `shanhai_save.json`。全部 Godot 回归、导入、导出和验包均使用 `--headless`、`--no-save`。最终日志无项目脚本、着色器或资源泄漏错误。macOS 启动时仍记录与 V1 相同的系统证书读取诊断 `get_system_ca_certificates: ret != noErr`。

| 检查 | 结果 |
|---|---|
| `node scripts/build-godot-bronze.mjs --check` | 通过，1392×1376，36 个区，6 px 边距。 |
| `node scripts/build-godot-layers.mjs --check` | 夫诸、饕餮、四卷山水通过。 |
| `node scripts/build-godot-journey-art.mjs --check` | 5 类地标、15/15 张 RGBA 图层与导入配置通过。 |
| `node scripts/check-godot-depth.mjs` | 95 个部件，每对 100 组投影。首 625、尾 625、翼 250 组均无新增断开，0 失败。 |
| `--path godot --import` | 成功，已注册 DebugPanel。 |
| `run_golden.tscn` | 默认、Off 各 405/405。 |
| [depth_checks.tscn](../../.test/godot-v2.3-final/logs/depth.log) | 7,332/7,332，最大坐标误差 0.000076 px。含 757 项局外查看与 213 项调试台专项检查，同坐标点击验证面板开时拦截、关后放行。 |
| `capture_shots.tscn -- --suite=all --no-save` | 高、低、Off 各 64/64，基础 14 + 深度 50。三档文件名与顺序一致，57–62 全部命中。无窗口模式只检查场景，不生成 PNG。 |
| [额外交叉测试](../../.test/godot-v2.3-final/logs/enemies-recipes.log) | 671/671。逐一进入 23 场战斗，检查开场与回收、23 × 10 种真灵装填和预览、1 血后攻击获胜，以及刑天和混沌半血转阶。 |
| [Release 导出](../../.test/godot-v2.3-final/logs/windows.log) 与 [独立验包](../../.test/godot-v2.3-final/logs/pack.log) | 在空目录以 EXE 为唯一资源包运行 `scripts/check-godot-pack.gd`，结果为 `true`。战斗层级、调试台、两套弹窗、10 个地图立牌和 15/15 张地标贴图通过，黄金数据和深度测试场景未入包。 |

[338 项 SHA-256 复核](../../.test/godot-v2.3-final/logs/protected-after.log) 全部一致，涵盖 [10 个指定核心文件](../../.test/godot-v2.3-final/logs/core.sha256)、其余核心代码、黄金回放及运行器、原画、导入配置与 `builds/`。已通过 `git diff --check`，未提交或推送。

## 待宿主机验收

在隔离用户目录使用 Vulkan Forward+、1920×1080、高画质抓取全部 64 张 PNG。重点核对以下画面。

- **51、57、58**　拨云候选卡底行留白，古方候选原画和高亮，滚轴词条与听牌卡是否遮字。
- **59、60**　奖励顶栏两按钮、兽骨分组与长词条滚动，卷 3 相柳五轴与补启提示。另实操牌库倾斜、配方页签和造物坛提前启封。
- **61、62**　刑天跃击与断首的遮挡、冲击帧和归位，调试台叠加及下拉菜单。Windows x64 原生启动 EXE 后核对 F12、输入穿透、音效、存读档和帧耗。

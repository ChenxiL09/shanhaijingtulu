# 《山海造化轮》Godot v2.2.0 最终交付报告

2026-12-27　Godot `4.8.stable.official.6b1d9928d`　基线 `b3f7bfb` 与工作区已有的 [M1 + M2](Godot-v2.2-M1-M2交付报告.md)、[M3](Godot-v2.2-M3交付报告.md)　[任务书](Godot-v2.2玩法体验与视觉立体化工程任务书.md)

**M4 七个局外页面、M5 无头回归和 Windows x64 Release 导出已完成。** 四档各通过 58 个场景，内嵌 PCK 验证通过。按本轮要求未启动 Forward+ 窗口，Vulkan 画面和 Windows 原生运行待验。

## 发布包

| 项目 | 实测 |
|---|---|
| Windows Desktop Release | [山海造化轮.exe](../../.test/godot-v2.2-final/windows/山海造化轮.exe) · PE32+ GUI x86-64 · 内嵌 PCK |
| 路径 | `.test/godot-v2.2-final/windows/山海造化轮.exe` |
| 大小 | 205,837,120 字节（196.30 MiB） |
| SHA-256 | `7eaba11860ff37cb59405d8b1758c0c93ef8feb34b48870b8d525394d91fd131` |
| 随包文件 | [LICENSES.txt](../../.test/godot-v2.2-final/windows/LICENSES.txt) 与 `godot/LICENSES.txt` 逐字节一致 |

包内项目版本实读为 `2.2.0`。沿用预设的关闭 Windows 资源改写及代码签名设置，未核验资源管理器中的文件版本。

## 本轮文件与行为

| 变更 | 内容 |
|---|---|
| 新增 `scripts/build-godot-journey-art.mjs` | Sharp 与 SVG 离线构图，复用山水、铜饰、轮盘和道具原画。固定种子，支持 `--check`。 |
| 新增 `godot/assets/depth/journey/` | `rest_pine`、`event_shrine`、`forge_furnace`、`altar_constellation`、`market_ghost` 各含 512×512 的 `icon.png` 和 1280×460 的 `bg.png`、`fg.png`，共 15 张 PNG 和 15 份 `.import`。[离线合成预览](../../.test/godot-v2.2-final/previews/landmarks.png) 仅展示静态美术。 |
| 修改 `godot/scenes/journey/journey_scene.gd` | 大捷赐礼使用 3 张厚边牌和 3 枚青铜玉简，加入翻飞、镌刻、朱印、遗物说明和防重复结算。行旅图使用三层山水、青铜立牌、分段飞白路径、悬停情报与缺图回退。松崖歇息加入烟气、松针、三栏实值、双色血条及常速 0.45 秒汇聚回血。铸炉双牌对比，鬼市、奇遇、造物坛显示结算前后气血。 |
| 修改 `godot/tests/depth_checks.gd`、`godot/tests/capture_shots.gd` | 新增 485 项行旅检查和 47–49 取景点。保留 50–56，计数为基础 14 + 深度 44。 |
| 修改 `godot/project.godot`、`godot/export_presets.cfg`、`scripts/check-godot-pack.gd` | 更新项目与预设版本。验包新增行旅地图和 15 张贴图，分别核验 M3 常驻 Boss 节点、两项弧光特效及清理。 |
| 新增本报告 | `docs/v2.0重制/Godot-v2.2最终交付报告.md` |

沿用原有掉落与轴位规则。没有对应轴的兽骨标记为「尚无此轴 · 无法镌刻」，保留其他候选。造物坛仅启封存档中已有的封印轴。未配独立原画的遗物沿用 `DataDB.item_texture` 的通用宝珠图标。

## 隔离回归

[实测日志](../../.test/godot-v2.2-final/logs/) 保存在本地。隔离 `HOME`、`CFFIXED_USER_HOME`、`TMPDIR` 和 `XDG_*`，确认 Godot 用户目录位于隔离主目录，全程未生成 `shanhai_save.json`。引擎命令使用 `/Users/a1234/homebrew/bin/godot --headless --path godot` 并传入 `--no-save`，验包从空目录单独加载 EXE。

| 命令或检查 | 结果 |
|---|---|
| `node scripts/build-godot-journey-art.mjs --check` | 15/15 通过尺寸、RGBA 覆盖、透明边距、导入配置检查。独立目录重建后 15 张 SHA-256 全部一致。 |
| `node scripts/build-godot-bronze.mjs --check` | 1392×1376，36 个分区，6 px 边距，通过。 |
| `node scripts/build-godot-layers.mjs --check` | 夫诸、饕餮和四卷山水通过。 |
| `node scripts/check-godot-depth.mjs --out=.test/godot-v2.2-final/attachments.json` | 95 部件，每对 100 组投影。首 625、尾 625、翼 250 组均无新增断开，0 失败。 |
| `--import` | 成功。最终日志无 GDScript 或 Shader 错误。macOS 启动时有既有的系统证书读取诊断，首次导入另有连续互通相机提示。 |
| `res://tests/run_golden.tscn` | 默认、`--depth-quality=off` 各 405/405。 |
| `res://tests/depth_checks.tscn` | 5,797/5,797，最大坐标误差 0.000076 px。覆盖四卷、23 个敌兽 ID、5 类地标、缺图降级、奖励单次入库、歇息 36/95 → +38 → 74/95、溢出及其余四页交互。 |
| `res://tests/capture_shots.tscn -- --suite=all --no-save` | 默认高档、中档、低档和 Off 各 58/58。四轮场景名称和顺序一致，47–56 齐备。无头运行不输出帧缓冲 PNG。 |
| 补充无头鼠标输入 | 点击灵牌、兽骨、收讫、地图奇遇、饮灵酿及吐纳，入库、余额、血量和站序均正确。 |
| `--export-release "Windows Desktop"` 与 `--headless --main-pack "$EXE" --script "$ROOT/scripts/check-godot-pack.gd" -- --no-save` | 导出成功。首次验包暴露旧脚本的特效计数不适用，修正后复验同一 EXE，`EMBEDDED PACK RESULT: true`。战斗、10 个地图立牌及 15/15 地标资源加载成功，黄金数据和深度测试场景未入包。 |

[10 个核心文件 SHA-256](../../.test/godot-v2.2-final/logs/core.sha256) 全部未变。开工前 339 个文件与仓库原有 475 项保护清单分别通过复核，涵盖核心、黄金回放及运行器、原画与 `builds/`。`git diff --check` 通过，未提交、推送或打标签。

## 待宿主机验收

在隔离用户目录下以 Vulkan Forward+、1920×1080、高画质运行全量取景，核对 58 张 PNG。重点检查以下画面，并在 Windows x64 原生启动 EXE 验证输入、声音、存档和实际帧耗。

- **47–49**　奖励牌面、玉简和长词条，地图视差边缘、精英与卷主轮廓、情报浮窗，松崖烟气与双色血条。另实操核对翻飞、盖印、回血时长及其余四处地标。
- **50–54**　破招浮窗、拨云候选、厚边牌倾斜、滚轴攻盾印和部位飞入，检查文字遮挡、裁切、层级和落点。
- **55–56**　帝江盲转墨雾与五行微光、刑天断首斧痕和断链，检查明暗、冲击帧及跳过后的归位。

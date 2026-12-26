# 《山海造化轮》Godot 4 水墨国漫迁移与优化方案

> **目标引擎**：Godot 4.x（桌面 `Forward+` / 移动端兼容 `Mobile` & `Compatibility`），工程目录：`godot/`。
> **美术定位**：《雾山五行》参考系水墨国漫动画美学（中暗青岚/赤霞/玄雪/墨渊四卷雾山 + 变量粗细重墨外描边 + 干脆赛璐璐矿彩 + HDR 局部真辉光 + 2 帧黑白水墨冲击帧）。
> **玩法红线**：100% 无损移植 `src/data/*` 与 `src/engine/*`（含 32 位精确 Mulberry32 随机数），并通过黄金回放夹具与原 TypeScript 引擎逐字段对拍。

## 一、核心工程结构

```text
godot/
  project.godot                 # 1920x1080 canvas_items/expand, hdr_2d=true, MSDF 字体
  default_bus_layout.tres       # Master (Compressor+Limiter) / Music (LowPassFilter) / SFX (Reverb) / UI
  data/                         # 由 scripts/export-godot-data.mjs 导出的全量 JSON 表
  assets/
    art/                        # art-backup 无损立绘 + wheels/items（交由 GPU Shader 实时水墨赛璐璐渲染）
    cards/                      # arcanaArt.ts 栅格化 512x400 透明符牌插画 PNG
    audio/                      # 由 scripts/export-godot-audio.mjs 离线渲染的 5 套四层音乐 + SFX 音轨
    fonts/                      # OFL 可商用 TTF 字体（MSDF 矢量级缩放）
  core/                         # 零渲染耦合的纯逻辑层（rng.gd / data_db.gd / combat / journey / ...）
  shaders/                      # ink_cel_character / ink_ribbon / ink_smear_trail / ink_impact_frame /
                                # shockwave_distort / reel_cylinder / card_foil_tilt / ink_fog_layer /
                                # scroll_transition / shield_hex
  presentation/
    audio_director.gd           # AudioStreamSynchronized 四层动态编曲 + 听牌低通滤镜 + 五声升调
    camera_rig.gd               # 二维 Simplex Trauma 震屏 + 定向推焦
    hitstop_controller.gd       # 局部顿帧（UI 保持 PROCESS_MODE_ALWAYS）
    event_director.gd           # 消费 VisualEvent 队列的协程导演
    fx/                         # ink_vfx_canvas / attack_choreographer / synth_choreographer /
                                # beat_scorer / card_choreographer
  scenes/
    title/                      # 活体造化轮标题场景
    battle/                     # ink_stage / beast_rig / enemy_rig / slot_machine / hand_fan / battle_scene
    journey/                    # 水墨舆图、奖励、铸炉、造物坛、鬼市、奇遇、结局战报
    ui/                         # 图鉴、命星与整备机匣、问道 36 关、设置与存档导入、首领 VS 剧场
  ui/theme/                     # ink_theme.gd（StyleBoxFlat 厚底重墨控件主题）
  tests/                        # run_golden.gd（黄金回放对拍） / capture_shots.gd（GPU 自动截图审查）
```

## 二、五大去页游化关键突破

1. **GPU 水墨国漫统一着色器 (`ink_cel_character.gdshader`)**：
   - 顶点阶段：双足严格锚定地面（`UV.y >= 0.88` 零偏移），胸腹体积守恒呼吸起伏、脊柱摇摆、末梢滞后风浪；
   - 片元阶段：8 方向变量粗细浓焦墨轮廓 `#131318` + 3 阶矿彩赛璐璐色块 + 冷松烟靛暗部 + 迎光边缘高光 + 0.01ms 零开销受击闪白（`flash_amount`）+ HDR 墨火溶解（`dissolve_amount`）+ 混沌/盲转涟漪扭曲。
2. **告别低质量糊状粒子堆砌**：
   - 主招式刀光、涛浪、藤鞭、赤焰、雷霆统一使用 **GPU Shader 流体水墨丝带 (`ink_ribbon.gdshader`)**（双层滚动 FBM + 枯笔飞白 + 重墨边框 + HDR `>1.5` 锋芯），配合 `WorldEnvironment` ACES 色调映射与选择性 HDR Bloom；
   - 配以 `ink_smear_trail.gdshader` 涂抹残影、`ink_impact_frame.gdshader` 2 帧黑白水墨冲击帧、`shockwave_distort.gdshader` 折射冲击波与物理落地弹跳碎盾。
3. **活体异兽个性与五段式流畅作画动作**：
   - 每只异兽基于程序化细分 `Polygon2D` + 二阶阻尼弹簧链（`Root / Chest / Neck / Tail / Wing / Aura`）驱动；
   - 按 5 大科属赋予独有待机性格（走兽刨地低吼、鳞虫蛇躯 S 形盘涌、羽禽抖羽微跃悬停、人神静浮转印、诡异相位微颤）+ 五行材质氛围；
   - 组合攻击覆盖 `5 科属 × 5 五行 × 6 阵型（含杂交二连、相生三段、纯血十脉、自创 9 天赋、全 10 真灵王牌）× 翼象附魔` 与全部 23 种敌方招式。
4. **2.5D 圆柱着色器机械造化轮与 *Balatro* 物理手牌**：
   - 造化轮采用 `reel_cylinder.gdshader` 真实 `asin` 圆柱投影 + 角速度 5 次采样运动模糊 + 过载红热蒸汽 + 盲转墨云声纹 + 听牌聚光心跳 + 实体竹漆拉杆；
   - 1–12 张手牌采用弹簧阻尼扇形排布 + `card_foil_tilt.gdshader` 假 3D 透视倾斜与烫金流光 + 贝塞尔水墨瞄准虚线。
5. **电影级动态声场 (`AudioDirector`)**：
   - 离线渲染原曲库 5 套四层同步音轨（`AudioStreamSynchronized`）+ 听牌低通截止压迫滤镜 + 五声音阶逐拍升调 + `AudioStreamRandomizer` 防机械重复。

## 三、数据与黄金回放验证闭环

- `scripts/export-godot-data.mjs` → 导出全部规则、95 部位、10 真灵、69 卡牌、23 敌人、36 问道关、装备/天赋/锚点 JSON；
- `scripts/export-godot-audio.mjs` → 无头 Chrome `OfflineAudioContext` 导出音轨与音效 WAV；
- `scripts/export-golden-replays.mjs` → 生成 RNG 向量 + 全机制战斗/游历回放夹具；
- `godot --headless --path godot --script res://tests/run_golden.gd` → 100% 逐字段校验通过。

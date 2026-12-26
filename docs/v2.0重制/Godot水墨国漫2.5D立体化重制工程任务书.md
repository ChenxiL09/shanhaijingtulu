# 《山海造化轮》Godot 水墨国漫 2.5D 立体化重制工程任务书

**文档版本：V1.0**  
**建议项目版本：Godot v2.1.0**  
**目标引擎：Godot 4.8**  
**工程根目录：`/Users/a1234/project/game_dev/shanhaijing/godot/`**  
**技术方向：Sprite Stacking、分层角色动画、关节加权网格、正交视差投影、水墨国漫渲染**  
**实施范围：Godot 版本表现层及配套美术资源、测试工具**

---

## 0. 任务书使用说明

本任务书基于当前项目源码、素材、数据表、战斗截图及测试脚本编写，可直接交付开发工程师或 AI 编程代理分阶段实施。

本次已完成只读核查，没有修改或写入任何项目文件，也没有启动会产生导入缓存、截图或存档的 Godot 测试。

文中有三类信息，需要实施人员明确区分。

| 类型 | 含义 |
|---|---|
| 现状 | 已通过当前工程源码或素材核实 |
| 实施要求 | 本次重制需要实现的功能和约束 |
| 建议初值 | 用于第一轮开发和调试的参数，需要根据实际效果校准 |

文中的性能预算、视差幅度、切片数量和动画参数属于工程设计目标。当前尚未进行升级后的 GPU 实测。

代码片段作为接口和核心算法骨架使用，需要结合原有代码完成集成、编译及回归验证。

---

# 第一部分 总体目标与工程边界

## 1.1 项目核心目标

在保留《山海造化轮》现有玩法、美术资产和战斗结构的基础上，实现以下五项升级。

1. 将青铜造化轮升级为具有机械厚度、内部结构、浮雕纵深、动态透视和惯性反馈的立体机关。
2. 将混成异兽升级为具备真实部位遮挡关系、关节联动和空间运动感的水墨角色。
3. 将真灵及 Boss 升级为精细分层、拥有独立骨骼动作和特殊攻击姿态的高品质角色。
4. 将战斗山水背景升级为多层空间场景，使运镜、角色运动和环境变化产生统一的纵深感。
5. 保留《雾山五行》方向的水墨国漫美学，强化重墨轮廓、矿彩色块、飞白、手绘变形和动作爆发力。

### 最终视觉目标

- 静止画面具有传统水墨画与国漫原画质感。
- 待机状态具有立体呼吸、部位转动和自然重心变化。
- 转轮操作具有真实的青铜机关机械反馈。
- 合成过程具有部位由远及近、逐步成形的空间感。
- 战斗过程具有近景扑击、纵深冲刺、远近遮挡和镜头冲击。
- 操作界面始终保持清晰稳定。

---

## 1.2 技术路线

采用混合式 2.5D 渲染方案。

| 对象 | 主要技术 | 辅助技术 |
|---|---|---|
| 青铜机身 | Sprite Stacking | 浮雕、边缘遮挡、动态阴影 |
| 造化轮滚轴 | 圆柱 UV 投影 | 端盖、机械传动、运动模糊 |
| 拉杆 | 轴向切片堆叠 | 透视缩放、弹簧回弹 |
| 齿轮 | 轮廓切片堆叠 | 轴心旋转、啮合联动 |
| 锁魂钉 | 小型实体切片 | 插入、遮挡、撞击反馈 |
| 混成异兽 | 2.5D 分层视差 | Polygon2D 加权网格 |
| 真灵 | 精细分层立绘 | 姿态切换、局部骨骼 |
| Boss | 多部位独立动画 | 局部切片、特殊动作 |
| 战斗背景 | 多层视差 | 动态雾气、空间运镜 |
| 水墨特效 | 分层粒子、动态网格 | 前后穿插、冲击帧 |
| UI | 原有 Control、CanvasLayer | 局部透视及按压反馈 |

### 技术边界

本期不要求构建完整可自由旋转的三维世界。

建议控制以下表现范围。

| 对象 | 建议可视角度 |
|---|---:|
| 造化轮常规交互 | 水平 ±3°，垂直 ±2° |
| 造化轮特殊演出 | 水平 ±6°，垂直 ±4° |
| 混成异兽待机 | 等效 ±3°～5° |
| 混成异兽攻击 | 等效 ±8°～12° |
| 真灵及 Boss | 等效 ±10°～15° |
| 特殊攻击姿态 | 通过补画关键角度扩展 |

机械零件拥有完整截面时，可以实现更大角度的旋转。

目前的异兽单视角原画缺少背面及部分遮挡区域的信息。完整 360° 观察功能需要额外制作多视角原画、体积切片或三维几何资源，暂不纳入本期。

---

## 1.3 必须保持不变的内容

本次属于表现层重制，以下内容不得因立体化改造而改变。

- 战斗伤害、护盾、倍率和五行计算。
- 随机数种子及 RNG 调用顺序。
- 转轮随机结果和停轮位置。
- 各轴槽位内容、锁定状态和附魔信息。
- 异兽成形、古方和真灵判定规则。
- 卡牌效果及出牌合法性。
- Boss 特殊机制。
- 游历、问道、天梯、图鉴和存档兼容性。
- 撤回逻辑。
- 现有演播速度及加速机制。
- 键盘、鼠标和已有触控映射行为。

原则上不修改以下战斗核心文件。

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

`data_db.gd` 可以扩展视觉配置和素材读取接口。

`save_manager.gd` 可以扩展显示偏好及测试存档隔离，但不得改变已有战斗存档字段含义。

---

# 第二部分 当前工程现状分析

## 2.1 已确认的工程配置

根据 [project.godot](godot/project.godot) 核查。

| 配置项 | 当前值 |
|---|---|
| 引擎版本标记 | Godot 4.8 |
| 渲染器 | Forward+ |
| 设计分辨率 | 1920 × 1080 |
| 拉伸方式 | `canvas_items` |
| 宽高比策略 | `expand` |
| HDR 2D | 已开启 |
| MSAA 2D | 2× |
| 当前导出目标 | Windows Desktop x86_64 |

现有全局节点包括：

```text
DataDB
SaveManager
AudioDirector
SceneRouter
```

本次不增加新的全局自动加载节点，深度计算和空间表现由战斗场景管理。

---

## 2.2 当前主要模块

| 文件 | 当前职责 | 改造方向 |
|---|---|---|
| [battle_scene.gd](godot/scenes/battle/battle_scene.gd) | 战斗场景组装、HUD、事件调度 | 统一视差输入与质量配置 |
| [slot_machine.gd](godot/scenes/battle/slot_machine.gd) | 转轮、锁定、拉杆、齿轮 | 机械切片及空间反馈 |
| [beast_rig.gd](godot/scenes/battle/beast_rig.gd) | 混成异兽和真灵 | 关节加权与精细分层 |
| [enemy_rig.gd](godot/scenes/battle/enemy_rig.gd) | 敌方立绘、受击、收妖 | Boss 多部位渲染 |
| [ink_stage.gd](godot/scenes/battle/ink_stage.gd) | 山水背景、雾气、灯光 | 多层山水视差 |
| [camera_rig.gd](godot/presentation/camera_rig.gd) | 震屏和缩放 | 虚拟观察角度及运镜 |
| [ink_dash.gd](godot/scenes/battle/ink_dash.gd) | 冲刺与残影 | 分层角色残影优化 |
| [ink_vfx_canvas.gd](godot/scenes/battle/ink_vfx_canvas.gd) | 水墨特效 | 前后景遮挡、坐标转换 |
| [event_director.gd](godot/presentation/event_director.gd) | 战斗演出编排 | 立体动作事件联动 |
| [ink_cel_character.gdshader](godot/shaders/ink_cel_character.gdshader) | 水墨角色渲染 | 关节权重、视差、描边优化 |
| [reel_cylinder.gdshader](godot/shaders/reel_cylinder.gdshader) | 圆柱滚轴投影 | 滚轴深度与采样优化 |
| [cabinet_metal.gdshader](godot/shaders/cabinet_metal.gdshader) | 青铜机身材质 | 铸造质感与凹槽阴影 |

---

## 2.3 当前美术资源规模

已核查现有数据文件。

| 资源类型 | 数量 |
|---|---:|
| 首部零件 | 25 |
| 躯干零件 | 25 |
| 尾部零件 | 25 |
| 翼部零件 | 10 |
| 象部零件 | 10 |
| 合计零件 | **95** |
| 真灵 | 10 |
| 敌方异兽 | 23 |
| 其中 Boss | 7 |
| 造化轮机型 | 5 |
| 躯干骨架模板 | 12 |
| 卡牌数据 | 69 |
| 战斗山水卷景 | 4 |

现有素材具备较高的复用价值。

特别需要注意：

- 当前 `bronze.png` 是青铜配件正面图集，尚未提供完整厚度截面。
- 当前 `mountains.png` 是四卷场景图集，尚未拆分为独立的远中近景。
- 当前 `spirits/six.png` 是六尊真灵图集，每尊仍为完整立绘。
- 当前 `fuzhu.webp` 为完整夫诸立绘。
- 当前敌方 `foes/taotie.webp` 和我方 `spirits/taotie.webp` 属于两个独立资产，不能混用。

---

## 2.4 现有系统中必须优先解决的问题

### 问题 A：异兽整图与分层渲染路径不统一

`BeastRig.set_lineup()` 当前存在两条路径。

```text
普通混成异兽
    └── 首、躯、尾、翼、象独立挂点

完整真灵
    └── 一张完整立绘 + 细分网格
```

真灵状态下，原有头部、尾部、翅膀挂点主要承担逻辑位置功能，无法直接驱动完整立绘中的对应部位。

因此真灵需要独立的分层资源描述。

### 问题 B：尾部整体移动容易脱节

前次静态测算结果如下。

| 测试内容 | 结果 |
|---|---:|
| 躯干与尾部组合 | 625 |
| 初始存在不透明区域重叠 | 601 |
| 初始没有达到重叠阈值 | 24 |
| 尾部直接外移 4 px 后新增断开 | 20 |
| 尾部直接外移 8 px 后新增断开 | 63 |
| 固定尾根并使用加权位移后新增断开 | 0 |

以上采用设计分辨率、当前角色缩放和 Alpha≥128 的静态透明通道检测。

这意味着新增视差时，必须固定关节连接区域。

### 问题 C：转轮目前已经有较好的圆柱投影

现有 Shader 已经实现：

```glsl
float a = asin(c.y * .993);
float barrel = cos(a);
```

因此不需要重新开发整个滚轴系统。

需要补充的是机身厚度、卷轴端盖、机械结构、窗口凹陷和动态空间关系。

### 问题 D：战斗坐标存在跨画布混用风险

当前工程同时使用：

- 世界舞台坐标。
- 角色节点全局坐标。
- HUD CanvasLayer 坐标。
- UI 特效层坐标。
- 屏幕采样 UV。

在引入额外运镜和视差后，如果继续混用 `global_position` 和局部坐标，可能出现：

- 飞行特效起点偏离异兽嘴部。
- 嫁接连线偏离尾部。
- 收妖轨迹无法准确进入图鉴按钮。
- 冲击波中心偏离实际受击位置。
- 卡牌拖拽目标与实际滚轴错位。

必须在 P0 建立统一转换规则。

### 问题 E：质量配置尚未形成完整渲染分级

当前 `SaveManager.prefs` 已存在：

```gdscript
"quality": "auto"
"simple": false
"shake": 1.0
"full_cinematic": false
```

但当前 `quality` 尚未落实为各渲染模块共同使用的画质分级。

本次应直接利用该字段。

---

# 第三部分 总体渲染架构

## 3.1 场景节点结构

继续使用现有 `Node2D + Control + CanvasLayer + ShaderMaterial` 架构。

建议将战斗场景组织为以下结构。

```text
BattleScene (Node2D)
│
├── WorldEnvironment
│
├── StageWorld (Node2D)
│   │
│   ├── InkStage
│   │   ├── SkyLayer
│   │   ├── FarMountainLayer
│   │   ├── FarFogLayer
│   │   ├── MiddleMountainLayer
│   │   ├── NearLandscapeLayer
│   │   ├── BattleGround
│   │   ├── AmbientParticles
│   │   └── PaperGrain
│   │
│   ├── BeastRig
│   │   ├── SmearLayer
│   │   ├── FootShadow
│   │   ├── Pivot
│   │   │   ├── AuraHolder
│   │   │   ├── AssemblyRoot
│   │   │   │   ├── WingHolder
│   │   │   │   ├── TailHolder
│   │   │   │   ├── BodyHolder
│   │   │   │   ├── FootInlayHolder
│   │   │   │   └── HeadHolder
│   │   │   ├── SpiritHolder
│   │   │   └── BuffLayer
│   │   └── Shield
│   │
│   ├── EnemyRig
│   │   ├── SmearLayer
│   │   ├── FootShadow
│   │   ├── Pivot
│   │   │   └── BossLayers / WholePortrait
│   │   └── Shield
│   │
│   ├── InkVfxCanvas
│   │   ├── RearEffects
│   │   ├── MainEffects
│   │   └── FrontEffects
│   │
│   └── ForegroundMist
│
├── CameraRig
├── HitstopController
├── EventDirector
│
├── ScreenEffects (CanvasLayer 5)
│   ├── Shockwave
│   └── ImpactFrame
│
├── HUD (CanvasLayer 10)
│   ├── TopStatus
│   ├── IntentPanel
│   ├── CombatBadges
│   ├── SlotMachine
│   ├── HandFan
│   └── WarSealButton
│
├── UIEffects (CanvasLayer 12)
├── BossDrama (CanvasLayer 95)
└── SettingsPanel (CanvasLayer 110)
```

其中 `ScreenEffects` 和 `UIEffects` 可以继续由现有 `InkVfxCanvas` 创建，不需要增加重复的 CanvasLayer。

当前战斗场景和老虎机主要通过 GDScript 动态创建节点，因此优先修改对应的 `_ready()` 和构建方法。

避免同时在 `.tscn` 和 `.gd` 中创建相同结构。

---

## 3.2 世界舞台绘制顺序

建议采用固定的绘制顺序。

| 模块 | 建议 `z_index` |
|---|---:|
| 天空、远山 | -100 |
| 远景山水 | -90 |
| 远层雾气 | -80 |
| 中景山体 | -70 |
| 近景山石 | -60 |
| 地面 | -50 |
| 角色后方特效 | -30 |
| 角色容器 | 0 |
| 主要攻击特效 | 20 |
| 前方攻击特效 | 30 |
| 伤害数字 | 35 |
| 前景薄雾、碎屑 | 40 |
| 宣纸颗粒 | 70 |

角色内部优先采用固定子节点顺序。

需要单独设置相对 `z_index` 时，将角色内部控制在有限范围内，例如 `-6～+6`，防止内部部件穿插到另一角色或特效层。

两只角色交错冲刺时，整体调整角色根节点的前后关系。

禁止每帧根据所有部件的虚拟深度执行全局排序。

---

## 3.3 单帧渲染流程

```text
战斗规则产生事件
        ↓
EventDirector 消费演出事件
        ↓
更新镜头、动作、各模块动画目标值
        ↓
计算统一观察方向及视差
        ↓
更新山水分层、机械结构、角色网格
        ↓
更新动态挂点和攻击目标
        ↓
生成前后景特效
        ↓
水墨着色、局部光照、冲击帧
        ↓
固定 HUD、滚轴数字、手牌和交互热区
```

所有表现动画只能读取战斗结果。

视觉模块不得重新执行随机抽取、槽位选择或伤害推导。

---

# 第四部分 统一空间数学模型

## 4.1 坐标系规范

建立五种明确的坐标空间。

| 坐标空间 | 含义 | 单位 |
|---|---|---|
| Artwork Space | 原画和切图的像素坐标 | 原图 px |
| Rig Space | 角色内部挂点与网格坐标 | 角色局部 px |
| Stage Space | 战斗舞台坐标 | 设计 px |
| UI Space | HUD、手牌、造化轮坐标 | 设计 px |
| Viewport Space | 同一 Viewport 下跨画布转换坐标 | Viewport 坐标 |

统一遵循：

```text
X 正方向 → 屏幕右侧
Y 正方向 → 屏幕下方
Z 正方向 → 靠近玩家
Z 负方向 → 远离玩家
```

当前工程主要定位值保持不变。

```text
设计分辨率        1920 × 1080
战斗舞台高度      464
我方异兽位置      (466, 413)
敌方异兽位置      (1430, 413)
我方基础缩放      0.80
敌方基础缩放      0.81
造化轮位置        (30, 444)
造化轮尺寸        1860 × 342
手牌区域起点      (162, 792)
出击按钮位置      (1652, 841)
```

---

## 4.2 虚拟深度 `depth_z`

`depth_z` 使用等效设计像素表示，帮助生成视差位移。

它与 Godot 的 `z_index` 分别承担不同职责。

- `depth_z` 控制视觉位移和空间体积。
- `z_index` 控制真实绘制顺序。
- 两者不直接自动映射。

### 建议初值

| 对象 | `depth_z` |
|---|---:|
| 远山 | -240 |
| 中景山水 | -140 |
| 后方雾气 | -80 |
| 地面 | 0 |
| 前景薄雾 | +45 |
| 异兽元素气场 | -60 |
| 远侧翅膀 | -35 |
| 尾部 | -20 |
| 躯干 | 0 |
| 近侧四肢 | +15 |
| 头部 | +35 |
| 近侧角、獠牙 | +45 |
| 机关背板 | -35 |
| 滚轴正面 | 0 |
| 玻璃窗口 | +12 |
| 铜质窗框 | +24 |
| 浮雕 | +38 |
| 拉杆球头 | +65 |

背景使用专门的移动倍率，避免直接套用完整角色视差幅度造成背景露边。

---

## 4.3 视差投影公式

采用小角度正交投影近似。

设：

- \(z\) 为虚拟深度。
- \(\theta\) 为水平观察偏角。
- \(\phi\) 为垂直观察偏角。
- \(k\) 为画质及表现强度系数。

则：

\[
\Delta x=kz\sin(\theta)
\]

\[
\Delta y=kz\cos(\theta)\sin(\phi)
\]

最终顶点位置为：

\[
P'=P+w(P)\cdot(\Delta x,\Delta y)
\]

其中 \(w(P)\) 是关节变形权重。

以水平偏角 8° 为例：

| 部位 | 深度 | 水平位移 |
|---|---:|---:|
| 头部 | +35 | +4.87 px |
| 躯干 | 0 | 0 px |
| 尾部 | -20 | -2.78 px |
| 远翼 | -35 | -4.87 px |
| 元素气场 | -60 | -8.35 px |

头部和元素气场之间产生约 13.22 px 的相对位移，能够提供明显的纵深反馈。

### 位移上限

| 模块 | 常态最大位移 | 特殊演出最大位移 |
|---|---:|---:|
| 角色主体部件 | 6 px | 12 px |
| 翅膀、气场 | 10 px | 18 px |
| 造化轮边框 | 2 px | 4 px |
| 拉杆及球头 | 4 px | 10 px |
| 背景近景 | 12 px | 20 px |
| 背景远景 | 4 px | 8 px |

所有限制均按设计分辨率定义。

---

## 4.4 关节加权数学模型

### 核心原则

关节中心保持稳定，末端逐渐增加视差。

设：

- \(P\) 为当前顶点。
- \(A\) 为关节锚点。
- \(r_0\) 为完全固定半径。
- \(r_1\) 为完全自由半径。

计算：

\[
d=\|P-A\|
\]

\[
t=\operatorname{clamp}
\left(
\frac{d-r_0}{r_1-r_0},0,1
\right)
\]

\[
w(P)=t^2(3-2t)
\]

示意：

```text
躯干连接处                                  尾梢
    │                                        │
    ●━━━━━━━●━━━━━━━━●━━━━━━━━●━━━━━━━━●
    0%      0%       26%       74%      100%

    固定区         逐渐增加变形              自由区
```

### 首版关节参数

以下半径按角色静止状态下的设计像素计算。

| 部位 | 固定半径 `r0` | 自由半径 `r1` |
|---|---:|---:|
| 普通头部 | 24 | 95 |
| 长颈头部 | 28 | 130 |
| 尾部 | 40 | 120 |
| 翅膀 | 36 | 145 |
| 四肢 | 20 | 90 |
| 鹿角、龙须 | 12 | 85 |
| 尾羽 | 32 | 160 |

尾部的 `40～120 px` 参数已经通过前次静态位移模拟，适合进入第一轮动态验证。

### 多挂点固定

对于躯干，不能只使用一个锚点。

应同时保护：

- 颈部连接区域。
- 尾根连接区域。
- 翼根连接区域。
- 足底接触区域。

多个保护区域采用最小权重合并。

\[
w_{body}=\min(w_{neck},w_{tail},w_{wing},w_{feet})
\]

需要保持脚底锚定的动作中，落地状态的足部权重应为零。

跳跃、扑击和悬浮通过角色整体节点进行位移。

---

## 4.5 精灵堆叠数学模型

造化轮正面朝向玩家，因此沿机械零件前后厚度方向制作截面。

设一个机械部件拥有 \(N\) 张切片。

第 \(i\) 张切片的深度为：

\[
z_i=z_{back}+
\frac{i}{N-1}(z_{front}-z_{back})
\]

每层的渲染位置为：

\[
P_i=P_{origin}+\operatorname{Project}(z_i)
\]

绘制顺序从后向前。

### 切片间距约束

相邻切片在屏幕上的投影距离建议控制在：

\[
|\Delta P_i|\leq 1.0\text{～}1.5px
\]

超过该范围时，优先采取：

1. 增加真正需要的截面。
2. 增加机械零件侧壁的连续填充。
3. 降低观察角度。
4. 预烘焙侧边及凹槽。

禁止简单重复整张带有完整纹理、描边和文字的正面图片。

---

## 4.6 坐标转换接口

新增文件：

```text
godot/presentation/ink_depth.gd
```

核心骨架：

```gdscript
class_name InkDepth
extends RefCounted

enum Quality {
    OFF,
    LOW,
    MEDIUM,
    HIGH
}

static func project(
    depth_z: float,
    yaw: float,
    pitch: float,
    strength: float = 1.0
) -> Vector2:
    return Vector2(
        sin(yaw),
        cos(yaw) * sin(pitch)
    ) * depth_z * strength


static func joint_weight(
    distance_px: float,
    fixed_radius: float,
    free_radius: float
) -> float:
    var span := maxf(0.001, free_radius - fixed_radius)
    var t := clampf(
        (distance_px - fixed_radius) / span,
        0.0,
        1.0
    )
    return t * t * (3.0 - 2.0 * t)


static func between(
    source: CanvasItem,
    target: CanvasItem,
    point: Vector2
) -> Vector2:
    var viewport_point := (
        source.get_global_transform_with_canvas() * point
    )
    return (
        target.get_global_transform_with_canvas()
        .affine_inverse() * viewport_point
    )


static func local_delta(
    mesh: CanvasItem,
    stage: CanvasItem,
    stage_delta: Vector2
) -> Vector2:
    var mesh_to_stage := (
        stage.get_global_transform_with_canvas()
        .affine_inverse()
        * mesh.get_global_transform_with_canvas()
    )
    return mesh_to_stage.affine_inverse().basis_xform(
        stage_delta
    )
```

### 使用规则

- `yaw`、`pitch` 内部统一使用弧度。
- UI 配置和调试面板可以使用角度。
- `between()` 仅用于同一 Viewport 下跨 CanvasItem 的点转换。
- `local_delta()` 用于位移向量转换，不能把平移量当成方向处理。
- 存在 `SubViewport` 时，通过其显示区域建立独立映射。
- 不得重复乘以 `rig_scale` 或 `facing`。
- 角色镜像由实际节点变换负责，避免 Shader 再反向一次。

Godot 的 `CanvasItem` 支持包含画布变换的全局矩阵，适合处理本工程的世界与 UI 坐标转换。[官方 CanvasItem 文档](https://docs.godotengine.org/en/stable/classes/class_canvasitem.html)

---

# 第五部分 水墨国漫美术与 Shader 保真规范

## 5.1 总体美术约束

以现有水墨原画为基础，强化下列特征。

| 视觉维度 | 实施要求 |
|---|---|
| 轮廓 | 浓淡变化明显，粗细不均 |
| 暗部 | 冷松烟墨、深靛、焦墨 |
| 明部 | 宣纸留白、矿彩固有色 |
| 金属 | 青铜、旧金、赤铜、玉石 |
| 动作 | 强调预备、爆发、停顿和余势 |
| 速度 | 手绘拖影、飞白、断墨 |
| 光照 | 局部硬边光、少量高亮 |
| 景深 | 通过遮挡、远近色彩、清晰度和位移产生 |
| 特效 | 水墨浪、火势、雷纹、墨迹爆发 |

禁止出现以下倾向：

- 大面积写实 PBR 金属。
- 塑料质感的圆滑反光。
- 全屏持续泛白的 Bloom。
- 高频 RGB 霓虹描边。
- 每一层切片重复黑色描边。
- 将异兽做成均匀厚度的纸片。
- 大角度旋转导致角色正面被压缩为细线。
- 大范围景深模糊导致角色细节无法识别。

---

## 5.2 水墨描边分级

当前角色 Shader 采用八方向采样。

建议扩展为三种用途。

| 用途 | 描边方式 |
|---|---|
| 完整异兽外轮廓 | 4～8 方向采样或烘焙外描边 |
| 分层连接区域 | 弱描边、局部遮罩 |
| 机械厚度切片 | 只保留侧壁颜色，不执行角色描边 |

新增角色 Shader 参数：

```glsl
uniform int outline_mode = 0;
uniform float outline_strength = 1.0;
uniform float seam_fade_px = 0.0;
uniform float depth_tone = 0.0;
uniform int outline_samples = 8;
```

取值约定：

```text
outline_mode = 0    原有描边
outline_mode = 1    弱化接缝描边
outline_mode = 2    使用原画边缘，不追加外描边
```

### 描边实施要求

- 完整立绘继续使用现有八方向重墨轮廓。
- 新分层原画优先由美术保留外轮廓。
- 被其他部件遮挡的切口区域降低描边。
- 接缝附近使用墨鬃、羽根、鳞片、青铜连接件进行视觉融合。
- 禁止为了消除接缝对所有内部轮廓执行统一模糊。
- `outline_mode=2` 时跳过额外轮廓采样循环，避免只改变最终颜色却仍然承担采样成本。

---

## 5.3 三阶赛璐璐明暗

保留 `ink_cel_character.gdshader` 当前主色调处理逻辑。

当前 Shader 主要明暗分段为：

```glsl
float tone =
    .206
    + .30 * step(.31, lum)
    + .31 * step(.64, lum);
```

本次新增深度明暗系数。

建议：

```text
最远侧部件     明度 0.85～0.93
远侧部件       明度 0.92～0.97
主体           明度 1.00
近侧部件       明度 1.00～1.06
重点金饰       局部高亮
```

深度色调变化必须轻微，避免五行属性的颜色发生误判。

---

## 5.4 HDR 和辉光

当前 `InkTheme.make_world_environment()` 使用：

```text
TONE_MAPPER_LINEAR
glow_hdr_threshold = 1.25
glow_intensity = 0.32
glow_bloom = 0.08
```

优先保留该配置。

现有角色 Shader 最终 RGB 上限为 `1.16`，低于环境辉光阈值 `1.25`。

因此如果需要让特定角色眼睛、符文或金饰产生真实 HDR 辉光，应增加局部发光遮罩，并单独控制高亮输出。

```glsl
uniform float emissive_strength = 0.0;

vec3 hdr_color = final_col
    + aura_color.rgb * emissive_mask
    * emissive_strength;
```

不得直接取消整个角色的颜色限制。

建议仅在以下时刻使用明显的局部辉光：

- 真灵显现。
- 锁魂钉触发。
- 五行能量汇聚。
- Boss 吞噬。
- 重击命中。
- 收妖溶解。

---

# 第六部分 美术资源制作规范

## 6.1 新增资源目录

```text
godot/assets/depth/
├── machine/
│   └── bronze/
│       ├── frame.png
│       ├── mask.png
│       ├── gears.png
│       ├── pin.png
│       ├── lever.png
│       └── shadow.png
│
├── spirits/
│   └── fuzhu/
│       ├── body.png
│       ├── head.png
│       ├── neck.png
│       ├── horn_near.png
│       ├── horn_far.png
│       ├── legs_near.png
│       ├── legs_far.png
│       ├── tail_near.png
│       ├── tail_far.png
│       ├── ornament.png
│       └── attack.png
│
├── foes/
│   └── taotie/
│       ├── body.png
│       ├── mane.png
│       ├── head.png
│       ├── jaw.png
│       ├── horn_near.png
│       ├── horn_far.png
│       ├── claw_near.png
│       ├── claw_far.png
│       ├── armor.png
│       ├── tassel.png
│       └── mouth.png
│
└── stage/
    ├── act1/
    ├── act2/
    ├── act3/
    └── act4/
```

每张机械 PNG 可以包含对应部件的多个截面。

允许后续根据实际打包结果合并为更少的图集。

所有新增资源必须独立于原有 `assets/art/` 和 `assets/inlays/`。

---

## 6.2 分层切图规范

### 角色切图

| 项目 | 规范 |
|---|---|
| 格式 | 透明 PNG 或无损 WebP |
| 通道 | RGBA |
| 色彩 | sRGB 原画 |
| 边缘 | 保留半透明毛发和飞白 |
| 透明边缘 | 修复透明区 RGB，避免黑边、白边 |
| 边界保护 | 至少保留 4～8 个原图像素，按描边半径扩展 |
| 隐藏区域 | 必须补画被遮挡的躯体和关节 |
| 纹理尺寸 | 以最终屏幕显示尺寸的约 1.5～2 倍为制作参考 |
| 透视 | 统一角色观察方向和光照方向 |
| 锚点 | 使用未裁剪母图坐标作为基准 |

每张切图至少记录：

```text
原图尺寸
裁剪矩形
旋转中心
父节点
关节位置
前后绘制顺序
虚拟深度
是否允许独立旋转
是否参加描边
是否参加残影
```

**禁止直接把完整立绘裁成互不重叠的碎片后进行旋转。**

关节下方必须存在可用于遮挡的补画区域。

### 机械切片

| 项目 | 规范 |
|---|---|
| 切片方向 | 沿部件实际厚度或转轴方向 |
| 对齐方式 | 所有截面共享同一机械轴心 |
| 视图 | 正交基准视图 |
| 中间层 | 绘制真实截面或侧壁轮廓 |
| 正面层 | 保留完整原有纹饰 |
| 背面层 | 必要的暗部轮廓 |
| 图集边距 | 每个单元至少 4 px 保护边 |
| 采样 | 默认线性过滤，使用区域裁剪 |
| 旋转 | 基于实际轴心旋转 |
| 层距 | 以最大观察角度下不出现断层为准 |

禁止使用整张 1860×342 机身图片重复堆叠十几次。

机身采用边框条、角饰、面具、齿轮等局部截面。

---

## 6.3 防止资源导出时被覆盖

当前 [export-godot-data.mjs](scripts/export-godot-data.mjs) 会重新生成：

```text
godot/data/parts.json
godot/data/recipes.json
godot/data/pose_spec.json
godot/assets/art/
godot/assets/inlays/
```

本次新增视觉配置单独存放：

```text
godot/data/depth_visuals.json
```

该文件由 Godot 视觉系统维护。

不要直接把深度配置写入当前自动导出的 `pose_spec.json`，否则后续重新导出数据时会覆盖修改。

原有 12 套躯干骨架仍通过 `DataDB.skeletons` 读取。

---

# 第七部分 性能预算与画质分级

## 7.1 性能目标

以下为项目建议验收预算。

P0 应在明确的测试设备上建立当前 Godot 版本基线，并记录实际硬件、渲染器、驱动和窗口分辨率。

### 桌面端性能目标

| 指标 | 高画质 | 中画质 | 低画质 |
|---|---:|---:|---:|
| 目标帧率 | 60 FPS | 60 FPS | 30～60 FPS |
| 稳态帧时间 P95 | ≤16.7 ms | ≤16.7 ms | ≤33.3 ms |
| 帧时间 P99 | ≤25 ms | ≤25 ms | ≤50 ms |
| 单次战斗新增常态 Draw Call | ≤45 | ≤25 | ≤8 |
| 战斗峰值新增 Draw Call | ≤80 | ≤45 | ≤16 |
| 新增 GPU 时间 P95 | ≤3.0 ms | ≤1.8 ms | ≤0.8 ms |
| 新增常驻纹理显存 | ≤96 MiB | ≤48 MiB | ≤16 MiB |
| 新增大面积全屏后处理 | 0 | 0 | 0 |

Draw Call 和 GPU 增量以同设备、同分辨率、同场景、同动作、立体化关闭时的结果为基准。

如果当前旧版已经超过绝对帧时间目标，需要单独记录存量性能问题，并优先确保本次新增开销可控。

---

## 7.2 当前已有的性能压力

当前转轮通过每轴独立 `SubViewport` 绘制五行内容。

以五轴为例：

```text
每轴显示宽度约 242 px
每轴 SubViewport 约 484 × 1100
共 5 个滚轴 SubViewport
```

另外，12 张手牌分别拥有：

```text
300 × 420 SubViewport
```

如果按 RGBA16F 每像素 8 字节估算，仅这些颜色缓冲的基础容量约为 31.8 MiB。

该估算不包含多重采样、附加缓冲、驱动分配及其他资源。

因此必须保留：

```gdscript
SubViewport.UPDATE_ONCE
```

当前 `_scroll()` 在跨越槽位行时刷新内容，正常视差和滚轴角度更新不应导致所有内容重新绘制。

[Godot SubViewport 更新模式说明](https://docs.godotengine.org/en/stable/classes/class_subviewport.html)

---

## 7.3 Shader 采样预算

| Shader | 当前主要成本 | 高画质目标 | 中画质目标 | 低画质目标 |
|---|---|---:|---:|---:|
| 角色水墨 | 主采样、8 向描边、边缘光、内部线条 | ≤11 次常规纹理采样 | ≤7 次 | ≤5 次 |
| 滚轴高速模糊 | 主采样及 11 次循环采样 | ≤11 次 | ≤7 次 | 1～3 次 |
| 机械切片 | 新增 | 每片 1 次 | 每片 1 次 | 单图 |
| 背景层 | 新增多层 | 每层 1 次为主 | 每层 1 次 | 原背景 |
| 残影 | 当前双 Alpha 采样 | 每层 2 次 | 每层 2 次 | 简化轮廓 |

以上优先按实际执行的纹理读取次数核算，程序噪声和 FBM 需要另外通过 GPU 时间验证。

当前 `reel_cylinder.gdshader` 的高速模糊循环为 `-5～5`，实际包含 11 个循环采样，另有主纹理采样。

可以复用中心样本，避免重复读取。

---

## 7.4 Overdraw 控制

精灵堆叠最重要的性能风险是透明纹理重复覆盖。

必须执行以下要求。

1. 机械切片使用局部小图集。
2. 不为每一个截面创建独立 `SubViewport`。
3. 避免数十张完整角色立绘相互覆盖。
4. 优先使用同图集、同材质连续绘制。
5. 静止机械零件只在参数变化时重绘。
6. 关闭不可见的高成本特效节点。
7. 控制大面积透明雾气数量。
8. 精细角色的透明裁剪区域尽量紧凑。

建议新增片元覆盖预算：

| 区域 | 增量覆盖面积目标 |
|---|---:|
| 全屏常态平均 | ≤0.8 倍屏幕面积 |
| 造化轮区域常态 | ≤1.5 倍该区域面积 |
| 单个异兽主体常态 | ≤3 倍其有效包围区域面积 |
| 终结技短时峰值 | 通过 GPU 时间和过绘热图单独验收 |

面积估算与 GPU 实际过绘需要分别记录。

Godot 官方性能文档也明确指出，多层透明对象重叠会明显增加填充率成本，移动端尤其敏感。[GPU 优化说明](https://docs.godotengine.org/en/stable/tutorials/performance/gpu_optimization.html)

---

## 7.5 画质分级

统一使用现有 `SaveManager.prefs["quality"]`。

| 功能 | Off | Low | Medium | High |
|---|---|---|---|---|
| 青铜切片 | 原版 | 预烘焙侧边 | 3～5 层 | 6～12 层 |
| 滚轴投影 | 原版 | 保留 | 保留 | 保留 |
| 角色关节修复 | 原版基线 | 开启 | 开启 | 开启 |
| 普通异兽视差 | 关闭 | 轻微 | 开启 | 完整 |
| 真灵分层 | 原图 | 原图 | 主体分层 | 完整分层 |
| Boss 分层 | 原图 | 原图 | 重点部位 | 完整分层 |
| 山水景深 | 原版 | 原版 | 3 层 | 5～6 层 |
| 角色描边 | 原版 | 简化 | 4 方向 | 8 方向 |
| 局部 HDR | 原版 | 关闭新增 | 部分 | 完整 |
| 动态视差 | 关闭 | 极低 | 标准 | 完整 |

### 配置优先级

```text
测试强制配置
    ↓
depth_enabled 总开关
    ↓
用户 quality 配置
    ↓
simple 简约特效限制
    ↓
分模块功能开关
    ↓
资源是否可用
```

其中：

- `off` 用于完整旧版对照和紧急回退。
- `simple=true` 时限制最高画质为 Low，关闭新增镜头偏转和高成本表现。
- `quality=auto` 首次进入推荐使用 Medium。
- `full_cinematic` 控制完整演出时长，不强制设备进入 High。
- 自动降级仅作用于表现层。

### 自动降级策略

推荐初始策略：

- 连续三个 2 秒统计窗口帧时间 P95 超过 22 ms，降低一级新增表现。
- 低画质持续超过 35 ms 时关闭额外切片和动态视差。
- 连续 20 秒满足恢复条件后，允许在下一次安全刷新时恢复一级。
- 不在冲刺、收妖、合成关键帧或转轮停轴中途重建整个角色。
- 自动降级结果保存在运行时，不覆盖玩家保存的 `auto` 偏好。
- 排除后台切换、窗口失焦、暂停和初次资源加载造成的错误判断。

---

# 第八部分 文件改动总清单

## 8.1 新增生产代码

建议以以下文件作为最小完整实现。

| 新增文件 | 职责 | 阶段 |
|---|---|---|
| `godot/presentation/ink_depth.gd` | 统一深度、投影、坐标和质量计算 | P0 |
| `godot/data/depth_visuals.json` | 机械、角色、景深视觉配置 | P0 |
| `godot/scenes/battle/sprite_stack.gd` | 局部机械切片渲染 | P1 |
| `godot/shaders/bronze_stack.gdshader` | 青铜切片统一材质 | P1 |
| `godot/scenes/battle/ink_rig_layers.gd` | 公共网格构建及精细分层装配 | P2/P3 |

新增测试文件：

| 文件 | 职责 |
|---|---|
| `godot/tests/depth_checks.gd` | 深度、锚点、资源、交互及动作断言 |
| `godot/tests/depth_bench.gd` | 实时性能采集和场景压力测试 |
| `godot/tests/depth_bench.tscn` | 独立性能测试入口 |
| `scripts/check-godot-depth.mjs` | 原画 Alpha、接缝和图集离线检查 |

新增美术资源使用第六部分的目录规范。

不引入第三方物理引擎、骨骼插件或新的运行时依赖。

离线图片分析复用项目已安装的 `sharp`。

---

## 8.2 现有文件逐一改动点

| 文件 | 需要修改的方法或区域 | 主要内容 |
|---|---|---|
| `godot/core/data_db.gd` | `ensure_loaded()`、纹理读取 | 视觉配置和附加素材 |
| `godot/core/save_manager.gd` | `prefs`、`save_all()` | 质量合法值、测试存档隔离 |
| `godot/scenes/ui/settings_panel.gd` | `_build()` | 画质和立体效果选项 |
| `godot/scenes/battle/battle_scene.gd` | `_ready()`、`_build_stage_world()`、`_refresh_all()` | 深度输入和模块联动 |
| `godot/presentation/camera_rig.gd` | `_process()`、`punch_zoom()` | 运镜、平滑观察参数 |
| `godot/scenes/battle/slot_machine.gd` | `_ready()`、`_rebuild()`、`_process()`、机械绘制 | 机关切片和动态视差 |
| `godot/shaders/cabinet_metal.gdshader` | `fragment()` | 机身暗部、铜质表现 |
| `godot/shaders/reel_cylinder.gdshader` | `fragment()` | 凹槽视差、模糊分级 |
| `godot/scenes/battle/war_seal_button.gd` | `_draw()`、`_process()` | 战印厚度反馈 |
| `godot/scenes/battle/beast_rig.gd` | `set_lineup()`、`_process()`、挂点及材质方法 | 混成及真灵立体化 |
| `godot/scenes/battle/enemy_rig.gd` | `set_enemy()`、`_process()`、受击及溶解 | Boss 分层立体化 |
| `godot/shaders/ink_cel_character.gdshader` | `vertex()`、`fragment()` | 关节、视差和描边 |
| `godot/scenes/battle/ink_stage.gd` | `_ready()`、`set_act()`、`set_parallax()` | 多层山水 |
| `godot/shaders/xuan_paper_grain.gdshader` | `fragment()` | 分层山水及原版兼容 |
| `godot/shaders/ink_fog_layer.gdshader` | `fragment()` | 远近雾气及计算分级 |
| `godot/scenes/battle/ink_dash.gd` | `advance()`、`_imprint()` | 分层残影降本 |
| `godot/shaders/ink_smear_trail.gdshader` | `fragment()` | 轮廓残影 |
| `godot/scenes/battle/ink_vfx_canvas.gd` | 特效创建、跨画布转换 | 前后景特效 |
| `godot/presentation/event_director.gd` | `bind_refs()`、`play_events()` | 事件与立体动作联动 |
| `godot/presentation/fx/attack_choreographer.gd` | 攻击、命中、反击、收妖 | 动态挂点与空间动作 |
| `godot/presentation/fx/synth_choreographer.gd` | `play_highlight()`、`summon()` | 空间合成演出 |
| `godot/presentation/fx/card_choreographer.gd` | `play_card()` | 目标位置修正 |
| `godot/presentation/fx/beat_scorer.gd` | `play_steps()` | 跨层得分轨迹 |
| `godot/scenes/battle/hand_fan.gd` | `_card_center_world()`、`_on_card_gui_input()` | 命中和拖拽坐标 |
| `godot/scenes/battle/boss_drama.gd` | `show_boss()` | 可选 Boss 分层入场 |
| `godot/tests/capture_shots.gd` | 全部测试入口及新增场景 | 视觉和交互回归 |

以下现有文件优先保持兼容：

```text
godot/tests/run_golden.gd
godot/tests/golden_replays.json
godot/project.godot
godot/export_presets.cfg
godot/ui/theme/ink_theme.gd
godot/scenes/ui/codex_scene.gd
```

只有实际需要新增导出资源或修改全局表现设置时，才修改对应文件。

---

# 第九部分 P0–P7 分阶段实施路线

## P0：统一深度架构与性能基线

### P0.1 目标

建立所有立体化功能共用的数学模型、坐标转换、配置入口、性能基线及关闭机制。

### P0.2 前置依赖

当前 Godot 版本可以完成原有资源导入、黄金回放及战斗场景测试。

### P0.3 涉及文件

```text
新增
godot/presentation/ink_depth.gd
godot/data/depth_visuals.json
godot/tests/depth_checks.gd
godot/tests/depth_bench.gd
godot/tests/depth_bench.tscn

修改
godot/core/data_db.gd
godot/core/save_manager.gd
godot/scenes/ui/settings_panel.gd
godot/scenes/battle/battle_scene.gd
godot/presentation/camera_rig.gd
godot/tests/capture_shots.gd
```

### P0.4 实施步骤

#### 步骤 1：建立初始配置

`depth_visuals.json` 第一版结构：

```json
{
  "version": 1,
  "machine": {
    "bronze": {
      "yawDeg": 3.0,
      "pitchDeg": 2.0,
      "maxYawDeg": 6.0,
      "maxPitchDeg": 4.0
    }
  },
  "parts": {
    "head": {
      "depthZ": 35,
      "fixedRadius": 24,
      "freeRadius": 95
    },
    "body": {
      "depthZ": 0
    },
    "tail": {
      "depthZ": -20,
      "fixedRadius": 40,
      "freeRadius": 120
    },
    "wing": {
      "depthZ": -35,
      "fixedRadius": 36,
      "freeRadius": 145
    },
    "aura": {
      "depthZ": -60
    }
  },
  "attachmentOverrides": {},
  "spirits": {},
  "foes": {},
  "stages": {}
}
```

后续 P1–P5 在同一文件中增量追加配置。

#### 步骤 2：扩展 DataDB

新增字段：

```gdscript
var depth_visuals: Dictionary = {}
```

新增读取接口：

```gdscript
func depth_texture(path: String) -> Texture2D:
    if not path.begins_with("res://assets/depth/"):
        return null
    return _load_tex(path)


func depth_profile(group: String, id: String) -> Dictionary:
    var profiles: Dictionary = depth_visuals.get(group, {})
    return profiles.get(id, {})
```

`ensure_loaded()` 增加可选视觉配置读取。

资源缺失时回退至当前原画和表现。

不得因可选分层资源缺失导致战斗无法进入。

#### 步骤 3：新增战斗场景导出字段

在 `battle_scene.gd` 增加：

```gdscript
@export_group("Depth Rendering")
@export var depth_enabled := true

@export_flags(
    "Machine",
    "Beast",
    "Spirit",
    "Stage",
    "Boss",
    "Effects"
)
var depth_features: int = 0

@export_range(0.0, 1.5, 0.05)
var depth_strength := 1.0

@export_range(0.0, 15.0, 0.5)
var max_actor_yaw := 10.0

@export_range(0.0, 8.0, 0.5)
var max_actor_pitch := 3.0
```

阶段开发期间依次启用各功能位。

```text
Machine    1
Beast      2
Spirit     4
Stage      8
Boss       16
Effects    32

全部开启    63
```

#### 步骤 4：统一模块接口

为主要表现节点建立以下方法。

```gdscript
func set_depth_quality(level: int) -> void

func set_view_angles(yaw: float, pitch: float) -> void

func reset_depth_pose() -> void
```

模块根据自身职责实现。

不要为了统一接口额外创建复杂继承体系。

#### 步骤 5：镜头观察参数

`camera_rig.gd` 新增：

```gdscript
signal view_changed(
    yaw: float,
    pitch: float,
    pan: Vector2
)

var view_yaw := 0.0
var view_pitch := 0.0

var target_yaw := 0.0
var target_pitch := 0.0

var depth_pan := Vector2.ZERO
```

平滑计算：

```gdscript
func update_view(dt: float) -> void:
    var t := 1.0 - exp(-9.0 * dt)

    view_yaw = lerpf(view_yaw, target_yaw, t)
    view_pitch = lerpf(view_pitch, target_pitch, t)

    view_changed.emit(
        view_yaw,
        view_pitch,
        depth_pan
    )
```

现有震屏中的高频振动不得完整传递给每一个局部部件。

分开维护：

- 低频观察偏转。
- 镜头推进。
- 高频冲击震动。
- 局部角色动作。

#### 步骤 6：设置面板

在 `SettingsPanel._build()` 增加：

```text
画面品质
[自动] [低] [中] [高] [原版]

立体效果
[开启 / 关闭]
```

新增：

```gdscript
signal graphics_changed
```

切换时保存偏好，并通知当前战斗场景。

在现有 `closed` 信号之外提供明确更新入口。

#### 步骤 7：建立测试隔离机制

`SaveManager` 新增测试运行时标记。

```gdscript
var test_no_save := false
```

测试入口启动时设置为 `true`。

`save_all()` 增加保护：

```gdscript
if test_no_save:
    return
```

测试初始化时使用独立的内存偏好、`archive`、`seen_fx` 和 `current_run`，避免测试结果被已有玩家存档污染。

重点处理 `SaveManager.mark_fx_seen()` 的隐式存档行为。

### P0.5 美术要求

不制作正式新原画。

只允许使用程序化测试用方块、轮廓和调试辅助线检查坐标。

### P0.6 验收标准

- 原版模式下黄金测试零失败。
- 原有 14 个截图场景全部可执行。
- 世界到 UI、UI 到世界转换误差小于 0.5 设计像素。
- 关闭所有新增功能时，不出现新增视觉变化。
- 三轴、四轴、五轴布局无变化。
- 完成初始性能基线报告。
- 测试运行不覆盖真实游戏存档。

### P0.7 降级开关

```text
depth_enabled = false
depth_features = 0
quality = off
```

---

# P1：青铜造化轮立体机关重制

## P1.1 目标

优先完成一台青铜古轮的立体化闭环。

具备：

- 青铜机身厚度。
- 饕餮浮雕。
- 窗口内凹。
- 滚轴端盖。
- 机械齿轮厚度。
- 立体锁魂钉。
- 拉杆前后运动。
- 停轮局部惯性。
- 战印按压反馈。

## P1.2 前置依赖

P0 已全部验收。

## P1.3 涉及文件

```text
godot/scenes/battle/sprite_stack.gd
godot/shaders/bronze_stack.gdshader
godot/scenes/battle/slot_machine.gd
godot/shaders/reel_cylinder.gdshader
godot/shaders/cabinet_metal.gdshader
godot/scenes/battle/war_seal_button.gd
godot/data/depth_visuals.json
godot/assets/depth/machine/bronze/
```

## P1.4 新增 SpriteStack 渲染组件

文件：

```text
godot/scenes/battle/sprite_stack.gd
```

建议类名：

```gdscript
class_name InkSpriteStack
extends Node2D
```

核心实现骨架：

```gdscript
class_name InkSpriteStack
extends Node2D

@export var atlas: Texture2D

@export_range(0.0, 128.0, 1.0)
var thickness := 24.0

@export var base_depth := 0.0

var slices: Array[Dictionary] = []
var view := Vector2.ZERO
var spin_angle := 0.0
var quality := InkDepth.Quality.HIGH


func configure(
    tex: Texture2D,
    layers: Array[Dictionary]
) -> void:
    atlas = tex
    slices = layers
    queue_redraw()


func set_view_angles(yaw: float, pitch: float) -> void:
    var next := Vector2(
        sin(yaw),
        cos(yaw) * sin(pitch)
    )

    if view.distance_squared_to(next) < 0.000001:
        return

    view = next
    queue_redraw()


func set_spin_angle(angle: float) -> void:
    if is_equal_approx(spin_angle, angle):
        return

    spin_angle = angle
    queue_redraw()


func _draw() -> void:
    if atlas == null or slices.is_empty():
        return

    for layer in slices:
        var z := float(layer["depth"])
        var src: Rect2 = layer["region"]
        var pivot: Vector2 = layer["pivot"]
        var size_px: Vector2 = layer["size"]
        var tint: Color = layer["tint"]

        draw_set_transform(
            view * (base_depth + z),
            spin_angle,
            Vector2.ONE
        )

        draw_texture_rect_region(
            atlas,
            Rect2(-pivot, size_px),
            src,
            tint,
            false,
            true
        )

    draw_set_transform(
        Vector2.ZERO,
        0.0,
        Vector2.ONE
    )
```

加载配置时必须先把 JSON 数组转换为 `Rect2`、`Vector2` 和 `Color`。

切片数组可以按照 `thickness` 等距生成，也可以读取美术提供的实际 `depth` 数值。

运行时不要每帧解析 JSON。

### 组件约束

- 同一零件使用一个 `Node2D` 管理切片。
- 静态的侧面颜色由切片图或 `tint` 表达。
- 所有机械截面按照从后向前的顺序绘制。
- 画质切换时重新生成可见切片列表。
- 旋转和观察视差分别计算。
- 不为每一片创建一个独立 ShaderMaterial。

单节点多次绘制可以降低节点管理成本，实际 Draw Call 合批结果必须通过性能采样确认。

---

## P1.5 青铜切片 Shader

新增：

```text
godot/shaders/bronze_stack.gdshader
```

核心实现：

```glsl
shader_type canvas_item;
render_mode unshaded;

uniform float warmth = 0.0;
uniform float flash_amount = 0.0;

uniform vec3 bronze_light : source_color =
    vec3(1.0, 0.76, 0.39);

void fragment() {
    vec4 c = COLOR;

    c.rgb *= vec3(
        1.0 + warmth * 0.08,
        1.0,
        1.0 - warmth * 0.06
    );

    c.rgb = mix(
        c.rgb,
        bronze_light,
        flash_amount * 0.32
    );

    COLOR = c;
}
```

利用 CanvasItem 默认的纹理和顶点颜色组合，保留切片的深浅变化。

机械切片不执行角色的八方向描边。

---

## P1.6 造化轮节点改造

当前 `SlotMachine` 必须继续继承 `Control`。

建议结构：

```text
SlotMachine (Control)
│
├── CabinetBase
├── RearHardware
│   ├── FrameStack
│   ├── BackPlate
│   └── RecessShadow
│
├── ReelWindows
│   ├── Drum_0
│   ├── Drum_1
│   └── Drum_N
│
├── FrontHardware
│   ├── BronzeBevel
│   ├── GearStacks
│   ├── MaskStacks
│   ├── LeverStack
│   └── PinStacks
│
├── GlassHighlights
├── Marquee
├── Labels
└── InteractionControls
```

现有交互控件可以继续保留原始父节点。

必须确保新的视觉层不会截获鼠标事件。

```gdscript
visual_control.mouse_filter = Control.MOUSE_FILTER_IGNORE
```

### `_ready()` 改动

- 保留原有机身尺寸。
- 增加前后机械容器。
- 初始化切片组件。
- 缓存部件节点引用。
- 保留 `_machine`、`_guide`、`_lever` 和现有按钮。
- 视觉层与命中层分离。

### `update_state()` 改动

新增机型检查。

```gdscript
var _machine_id := ""
var _depth_active := false
```

机型发生变化时重新选择机械配置。

```gdscript
var next_id := str(state.get("machineId", "bronze"))

if next_id != _machine_id:
    _machine_id = next_id
    _rebuild_cabinet_depth()
```

仅对当前已经拥有完整资源的机型启用新表现。

其他机型继续使用旧版结构。

### `_rebuild()` 改动

保留：

```gdscript
const WINDOW := Rect2(267, 59, 1326, 210)
const PITCH := 110.0
const GAP := 28.0
```

当前实际轴宽：

| 轴数 | 轴宽 |
|---|---:|
| 3 轴 | 423 px |
| 4 轴 | 310 px |
| 5 轴 | 242 px |

轴间距只有 28 px，原有机械分隔条宽度约为 22 px。

因此齿轮、铜框等视觉位移必须受到间隙约束，避免遮挡相邻轴的文字和选中提示。

每个 `_drums` 项可以增加：

```gdscript
{
    "gear_stack": null,
    "pin_stack": null,
    "cap_left": null,
    "cap_right": null,
    "depth_kick": 0.0,
    "depth_velocity": 0.0
}
```

轴重建时必须释放对应的附加节点，防止重复生成。

---

## P1.7 滚轴圆柱 Shader 改造

保留当前五行纹理和 `asin()` 投影结构。

新增：

```glsl
uniform vec2 view_offset = vec2(0.0);
uniform float recess_strength = 0.32;
uniform float cylinder_depth = 0.0;
uniform float stop_kick = 0.0;
uniform int blur_samples = 11;
```

核心思路：

```glsl
vec2 c = UV * 2.0 - 1.0;

float angle = asin(
    clamp(c.y * 0.993, -0.999, 0.999)
);

float barrel = cos(angle);

float surface_depth = 1.0 - barrel;

vec2 shifted = UV
    + view_offset
    * surface_depth
    * cylinder_depth;
```

将上述偏移应用于滚轴曲面的采样过程。

具体要求：

- 窗口正中心位置尽量保持不变。
- 上下弯曲区域产生更明显的视差。
- 高速旋转时保留纵向运动模糊。
- 停轮位置不依赖深度参数。
- 不改变 `d.stop`、`d.roll` 和 `currentIndex`。
- 所有 Shader 参数归零时恢复当前投影。
- UV 不允许越过五行纹理的有效边界。

### 运动模糊优化

当前原始权重循环的归一化常量为 `8.48`。

调整采样数量后必须动态计算对应的权重总和，防止不同画质下出现滚轴亮度跳变。

---

## P1.8 机械联动

继续复用现有字段：

```gdscript
_pull
_velocity
_clock
_drums
d.angle
d.speed
d.drop
d.pin
_flash
```

建议机械参数：

| 动作 | 建议时间 | 反馈 |
|---|---:|---|
| 拉杆下压 | 跟随输入 | 球头放大、轴承转动 |
| 拉杆回弹 | 180～260 ms | 弹簧回位 |
| 转轮启动 | 60～90 ms | 机关后坐 |
| 单轴停轮 | 100～190 ms | 端盖与铜框震动 |
| 锁魂钉插入 | 135 ms 左右 | 下沉、机械火花 |
| 锁魂钉拔出 | 120～180 ms | 轻微回弹 |
| 真灵达成 | 200～350 ms | 铜纹亮起、浅透视推进 |

不要额外增加战斗事件等待时长。

已有的 `drum_stopped` 信号只触发一次。

---

## P1.9 交互命中约束

以下方法保持现有语义：

```gdscript
reel_at()
get_reel_center_world()
set_card_target_mode()
pulse_lock()
play_spin_anim()
accelerate_spin()
```

建议补充：

```gdscript
func get_reel_center_viewport(idx: int) -> Vector2:
    for d in _drums:
        if d.index == idx:
            return (
                get_global_transform_with_canvas()
                * d.rect.get_center()
            )
    return get_global_transform_with_canvas() * (size * 0.5)
```

`reel_at()` 应统一接收约定好的 Viewport 坐标，使用各命中控件的逆变换判断。

```gdscript
func reel_at(viewport_pos: Vector2) -> int:
    for d in _drums:
        var hit: Control = d.hit
        var local := (
            hit.get_global_transform_with_canvas()
            .affine_inverse() * viewport_pos
        )

        if Rect2(Vector2.ZERO, hit.size).has_point(local):
            return d.index

    return -1
```

同步修改 `HandFan._on_card_gui_input()` 中传入的拖拽终点。

保留原有 `WarSealButton._has_point()` 的圆形命中区域。

---

## P1.10 美术制作要求

| 部件 | 建议高画质截面数 |
|---|---:|
| 青铜框条与转角 | 8 |
| 饕餮兽面 | 8～10 |
| 齿轮 | 4～6 |
| 锁魂钉 | 4～6 |
| 拉杆轴承 | 8 |
| 战印立体底座 | 6 |
| 卷轴端盖 | 4～8 |

球头可以继续使用 `InkTheme.fitting(3)`，配合局部缩放、移动和动态高光。

现有 `InkTheme.fitting(2)` 可以作为饕餮浮雕的最前层。

### P1.11 验收标准

- 青铜古轮在轻微侧转时可以看到实体厚度。
- 三、四、五轴全部正确显示。
- 滚轴中心符号清晰。
- 相邻轴的文字和指示器不被机械结构遮挡。
- 锁定、断轴、盲转、百搭、附魔状态均正常。
- 点击和完整拉杆下拉各触发一次转轮。
- 不完整下拉不会转轮。
- 所有滚轴最终位置与战斗结果完全一致。
- 原有 SubViewport 不因鼠标移动而重新绘制整条卷轴内容。

### P1.12 降级

```text
Machine 功能位关闭
    → 恢复原版机身与滚轴

High → Medium
    → 减少切片，保留端盖及机械反馈

Medium → Low
    → 单图侧边和烘焙阴影
```

---

# P2：混成异兽五部位立体化

## P2.1 目标

完成全部 95 个现有部位的通用 2.5D 表现能力。

优先解决：

- 头、躯、尾、翼、象的深度差异。
- 关节脱节。
- 角色整体纸片感。
- 转头、摆尾和展翼的空间变化。
- 顽石及夔牛足低重叠组合。
- 三头、嫁接等附加表现的挂点兼容。

## P2.2 前置依赖

P0 深度模型可用，P1 的机台稳定性已通过验证。

## P2.3 涉及模块

```text
godot/scenes/battle/beast_rig.gd
godot/scenes/battle/ink_rig_layers.gd
godot/shaders/ink_cel_character.gdshader
godot/data/depth_visuals.json
godot/core/data_db.gd
scripts/check-godot-depth.mjs
```

---

## P2.4 提取公共网格构建方法

目前 `BeastRig` 和 `EnemyRig` 分别实现了一份高度相似的 `_make_subdiv_mesh()`。

提取至：

```text
godot/scenes/battle/ink_rig_layers.gd
```

基础接口：

```gdscript
class_name InkRigLayers
extends RefCounted

static func make_mesh(
    tex: Texture2D,
    target_size: Vector2,
    center_offset: Vector2,
    mat: ShaderMaterial,
    cols: int,
    rows: int
) -> Polygon2D:
    var mesh := Polygon2D.new()
    mesh.texture = tex
    mesh.material = mat

    var ts := tex.get_size()
    var fit := minf(
        target_size.x / ts.x,
        target_size.y / ts.y
    )

    var extent := ts * fit
    var vertices := PackedVector2Array()
    var uvs := PackedVector2Array()
    var polygons: Array = []

    for y in range(rows + 1):
        for x in range(cols + 1):
            var uv := Vector2(
                float(x) / cols,
                float(y) / rows
            )

            vertices.append(
                center_offset
                + (uv - Vector2(0.5, 0.5)) * extent
            )

            uvs.append(uv * ts)

    for y in range(rows):
        for x in range(cols):
            var i := y * (cols + 1) + x

            polygons.append(
                PackedInt32Array([
                    i,
                    i + 1,
                    i + cols + 2,
                    i + cols + 1
                ])
            )

    mesh.polygon = vertices
    mesh.uv = uvs
    mesh.polygons = polygons

    return mesh
```

先保持原有网格结果一致，再增加关节相关逻辑。

Godot `Polygon2D.uv` 中每个顶点应有对应的纹理坐标。[Polygon2D 官方文档](https://docs.godotengine.org/en/stable/classes/class_polygon2d.html)

### 网格密度建议

| 部位 | 当前 | 建议 High |
|---|---|---|
| 头部 | 6×6 | 8×8 |
| 躯干 | 10×6 | 12×8 |
| 尾部 | 8×6 | 12×8 |
| 翅膀 | 8×6 | 12×8 |
| 气场 | 6×6 | 6×6 |
| 完整真灵 | 10×6 | 根据拆层尺寸设置 |
| 完整敌方 | 10×8 | 原图回退时保持 |

关节区域需要有足够的顶点覆盖。

如果规则网格在锚点附近缺少顶点，应插入关节保护区的行列或额外控制点，避免连续权重公式在稀疏网格上失效。

---

## P2.5 角色 Shader 新增 Uniform

文件：

```text
godot/shaders/ink_cel_character.gdshader
```

增加：

```glsl
uniform int depth_mode = 0;

uniform vec2 depth_shift_local = vec2(0.0);

uniform vec2 joint_local = vec2(0.0);

uniform vec2 rest_scale = vec2(1.0);

uniform float joint_fixed_radius = 40.0;

uniform float joint_free_radius = 120.0;

uniform float depth_strength = 1.0;

uniform float depth_tone = 0.0;

uniform int outline_mode = 0;

uniform float outline_strength = 1.0;

uniform int outline_samples = 8;
```

模式定义：

```text
0  旧版网格动画
1  单关节固定
2  躯干及足底保护
3  无关节自由层
4  刚性附加层
```

### 关节权重函数

```glsl
float joint_weight(vec2 p) {
    vec2 d = (p - joint_local) * rest_scale;

    float distance_px = length(d);

    float span = max(
        0.001,
        joint_free_radius - joint_fixed_radius
    );

    float t = clamp(
        (distance_px - joint_fixed_radius) / span,
        0.0,
        1.0
    );

    return t * t * (3.0 - 2.0 * t);
}
```

### 顶点核心逻辑

需要把现有顶点动画整合到单独的增量计算中。

```glsl
void vertex() {
    vec2 original = VERTEX;
    vec2 pos = original;

    // 保留现有呼吸、摆动、压缩、倾斜等计算。
    // 这些逻辑最终写入 pos。

    vec2 motion = pos - original;

    float w = 1.0;

    if (depth_mode == 1) {
        w = joint_weight(original);
    }

    if (depth_mode == 2) {
        w = 1.0 - smoothstep(
            0.78,
            0.90,
            UV.y
        );
        // 此处进一步合并颈、尾、翼挂点保护权重。
    }

    vec2 shift = depth_shift_local * depth_strength;

    if (depth_mode == 0) {
        VERTEX = pos;
    } else if (depth_mode == 4) {
        VERTEX = original;
    } else {
        VERTEX = original + w * (motion + shift);
    }
}
```

刚性层通过父节点变换完成运动。

需要避免现有 `part_mode` 中的呼吸摆动对固定关节产生残余位移。

Godot CanvasItem Shader 的 `VERTEX` 默认处于节点局部像素空间，因此 `depth_shift_local` 必须是转换后的局部位移。[CanvasItem Shader 官方文档](https://docs.godotengine.org/en/stable/tutorials/shaders/shader_reference/canvas_item_shader.html)

---

## P2.6 BeastRig 改造

### 新增字段

```gdscript
var _depth_quality := InkDepth.Quality.OFF

var _depth_view := Vector2.ZERO

var _depth_meshes: Array[Dictionary] = []

var _assembly_root: Node2D

var _foot_inlay_holder: Node2D

var _lineup_key := ""

var _layered_spirit := false
```

### `_ready()` 修改

建立共享的 `_assembly_root`，让躯干和各关节处于相同的整体缩放空间。

```text
Pivot
├── AuraHolder
├── AssemblyRoot
│   ├── WingHolder
│   ├── TailHolder
│   ├── BodyHolder
│   ├── FootInlayHolder
│   └── HeadHolder
├── SpiritHolder
└── BuffLayer
```

`_pivot` 继续承担：

- 整体冲刺。
- 面向。
- 重心。
- 跳跃。
- 受击后退。
- 全身倾斜。

`_assembly_root` 承担共同的躯体形变。

部件节点只承担局部旋转、缩放和网格变形。

### `set_lineup()` 修改

继续保留当前骨架解析顺序：

```text
body.parentId
    ↓
body.assetKey
    ↓
sheep
```

注意当前 `dragon` 的 `parentId` 为 `serpent`，新实现必须复现现有解析规则，不能假设所有部件都按自身 ID 寻找骨架。

新增处理流程：

```text
解析部位 ID
    ↓
检查是否需要重新构建
    ↓
检查真灵精细分层配置
    ↓
检查特殊挂点覆盖
    ↓
构建或复用网格
    ↓
绑定深度和关节参数
    ↓
恢复状态表现
```

### 避免重复重建

当前 `BattleScene._refresh_all()` 会调用：

```gdscript
beast.set_lineup(...)
enemy.set_enemy(...)
```

目前这两个接口会清理并重新构建网格。

增加结构签名。

```gdscript
var next_key := JSON.stringify([
    part_ids,
    spirit_id,
    broken,
    _depth_quality
])
```

当结构签名不变时：

- 更新盲转。
- 更新百搭。
- 更新护盾。
- 更新状态色彩。
- 更新 buff。

不重复创建主网格和 ShaderMaterial。

需要保证断轴、真灵切换、特殊装备变化和画质切换能够正常触发重建。

---

## P2.7 部件深度绑定

参考接口：

```gdscript
func register_depth_mesh(
    mesh: Polygon2D,
    profile: Dictionary,
    joint: Vector2
) -> void:
    var mat := mesh.material as ShaderMaterial

    mat.set_shader_parameter("depth_mode", 1)
    mat.set_shader_parameter("joint_local", joint)

    mat.set_shader_parameter(
        "joint_fixed_radius",
        float(profile.get("fixedRadius", 40))
    )

    mat.set_shader_parameter(
        "joint_free_radius",
        float(profile.get("freeRadius", 120))
    )

    _depth_meshes.append({
        "mesh": mesh,
        "material": mat,
        "depth": float(profile.get("depthZ", 0))
    })
```

每帧根据观察方向计算：

```gdscript
func _update_depth(stage: Node2D) -> void:
    for item in _depth_meshes:
        var mesh: Polygon2D = item.mesh

        if not is_instance_valid(mesh):
            continue

        var delta := InkDepth.project(
            item.depth,
            _depth_view.x,
            _depth_view.y
        )

        var local := InkDepth.local_delta(
            mesh,
            stage,
            delta
        )

        item.material.set_shader_parameter(
            "depth_shift_local",
            local
        )
```

正式实施时，在视差或变换发生有效变化时更新参数。

`rest_scale` 需要绑定静止姿态下的实际显示比例，而非每帧变化的攻击缩放。

---

## P2.8 24 组低重叠组合专项修复

这是 P2 的强制验收项目。

本次重新只读测算了现有 625 组搭配，确定零重叠的 24 组为：

- 顽石 `rock`，19 组。
- 夔牛足 `kuiniu`，5 组。

### A. 顽石 19 组

当前顽石使用普通尾部挂点。

现有尾部绘制偏移：

```gdscript
Vector2(-72, -62)
```

顽石具有完全不同的轮廓，需要更靠近身体。

本次额外进行了静态角度试算，在以下条件下寻找初始水平修正值：

```text
角色缩放 0.80
尾部旋转 -0.05 / 0 / +0.05 rad
Alpha ≥128
躯干与尾部有效重叠 ≥64 个设计像素采样点
偏移以 8 个尾部局部像素为步长
```

推荐初始修正表如下。

| 躯干 ID | 水平修正 `dx` |
|---|---:|
| `sheep` | +32 |
| `serpent` | +48 |
| `turtle` | +24 |
| `horse` | +48 |
| `beast` | +40 |
| `dragon` | +16 |
| `basilisk` | +24 |
| `rot` | +40 |
| `obsidian` | +48 |
| `jadeShell` | +24 |
| `bronzeHide` | +40 |
| `fogPelt` | +48 |
| `coiled` | +32 |
| `smelter` | +40 |
| `cloudFleece` | +16 |
| `riverShell` | +24 |
| `reefShell` | +24 |
| `jadeSteed` | +48 |
| `redSteed` | +48 |

另外三个初始存在少量重叠、但稳定性偏弱的组合，建议一并验证：

| 躯干 ID | 建议 `dx` |
|---|---:|
| `blaze` | +16 |
| `furnaceArmor` | +16 |
| `thornFleece` | +24 |

这些数值是原画几何试算得到的开发初值，尚未覆盖呼吸、冲刺、装配弹簧及实时描边。

#### 配置方式

```json
{
  "attachmentOverrides": {
    "rock": {
      "maxRotation": 0.05,
      "depthZ": -8,
      "offsetXByBody": {
        "sheep": 32,
        "serpent": 48,
        "turtle": 24,
        "horse": 48,
        "beast": 40,
        "dragon": 16,
        "basilisk": 24,
        "rot": 40,
        "obsidian": 48,
        "jadeShell": 24,
        "bronzeHide": 40,
        "fogPelt": 48,
        "coiled": 32,
        "smelter": 40,
        "cloudFleece": 16,
        "riverShell": 24,
        "reefShell": 24,
        "jadeSteed": 48,
        "redSteed": 48,
        "blaze": 16,
        "furnaceArmor": 16,
        "thornFleece": 24
      }
    }
  }
}
```

实际使用时修改绘制中心：

```gdscript
var tail_offset := Vector2(-72, -62)

if tail_id == "rock":
    var cfg: Dictionary = DataDB.depth_visuals.get(
        "attachmentOverrides", {}
    ).get("rock", {})

    var offsets: Dictionary = cfg.get(
        "offsetXByBody", {}
    )

    tail_offset.x += float(
        offsets.get(body_id, 0.0)
    )
```

顽石应表现为贴附身体的沉重岩石结构。

- 降低摆动。
- 限制旋转。
- 减少视差。
- 必要时增加短小的岩甲连接结构。
- 不得改变其垃圾部位属性及战斗效果。

特别注意，试炼机制可能把 `rock` 加入多个轴。上述覆盖只能在实际渲染槽位为尾部时应用，其他轴需要单独验证。

---

### B. 夔牛足 5 组

具体组合：

```text
horse + kuiniu
obsidian + kuiniu
fogPelt + kuiniu
jadeSteed + kuiniu
redSteed + kuiniu
```

只读核查发现一个重要问题。

虽然 `kuiniu` 在战斗规则中属于尾轴，但其美术定义为：

```json
{
  "socket": "forepaw"
}
```

原网页实现 [Art.tsx](src/ui/Art.tsx#L266) 已将基础尾部与足部装备分开绘制。

当前 Godot 的 `DataDB.part_texture("kuiniu")` 会优先读取：

```text
res://assets/inlays/kuiniu.png
```

这是一张足饰原画。

如果直接将其作为完整尾巴绘制，会导致挂点语义错误。

#### 正确修复方案

```text
规则部位 ID       kuiniu
规则槽位          tail
基础尾部原画       claw.webp
附加装备原画       kuiniu.png
附加装备挂点       DataDB.feet[torso_key]
```

新增基础素材读取接口：

```gdscript
func base_part_texture(part_id: String) -> Texture2D:
    var part: Dictionary = parts.get(part_id, {})

    var key := str(
        part.get("assetKey", part_id)
    )

    return _load_tex(
        "res://assets/art/parts/" + key + ".webp"
    )
```

新增外观识别：

```gdscript
func is_foot_inlay(part_id: String) -> bool:
    var cfg: Dictionary = DataDB.inlays.get(
        part_id, {}
    )

    return (
        cfg.get("socket", "") == "forepaw"
        and ResourceLoader.exists(
            "res://assets/inlays/" + part_id + ".png"
        )
    )
```

根据当前骨架坐标：

```gdscript
var feet: Array = DataDB.feet.get(
    torso_key,
    DataDB.feet["sheep"]
)

var rear := Vector2(
    feet[0] - 300,
    feet[1] - 348
)

var front := Vector2(
    feet[2] - 300,
    feet[3] - 348
)
```

使用 `rear` 和 `front` 放置足部装备。

现有基础 `claw.webp` 与上述五种躯干在静态检查中均存在有效重叠，具备作为基础尾部的条件。

#### 同类资源兼容

同时核查以下四种已经存在独立足饰图片的部件：

```text
gouMang
kuiniu
flameHeel
goldHook
```

以现有网页美术映射和实际原画为准建立基础尾部映射。

`scorpion` 虽然也有 `forepaw` 类型标记，但目前没有对应的独立 PNG 足饰，必须保留可用的原有素材路径。

不得仅凭 `socket=forepaw` 就隐藏原有部件。

---

## P2.9 动态挂点兼容

需要更新：

```gdscript
get_socket_world()
get_muzzle_world()
_rebuild_buff_visuals()
```

重点处理：

- 首部。
- 嘴部。
- 胸腔。
- 尾根。
- 翼根。
- 元素气场。
- 三头附加头部。
- 嫁接连接线。

当前 `get_muzzle_world()` 使用头部挂点加固定世界偏移。

改造后应采用：

```gdscript
func get_muzzle_world() -> Vector2:
    return _head_holder.to_global(
        _muzzle_local
    )
```

对于受到 Shader 视差影响的嘴部，需要使用相同权重计算其附加位移，或者将嘴部所在的刚性头部变换提到 CPU 节点层。

`_Vein` 的头尾位置必须在角色动作过程中持续更新。

不能只在创建嫁接效果时计算一次位置。

---

## P2.10 验收标准

- 95 个原部位均可正常显示。
- 全部 625 组躯干与尾部完成静态回归。
- 上述 24 组异常组合全部完成针对性修复。
- 原有 601 组不得新增断开。
- 重点检查 25×25 首躯组合和 25×10 翼躯组合。
- 角色待机时足底稳定。
- 角色攻击时关节不撕裂。
- 五轴视差下，头、翼、尾和元素气场具有独立空间反馈。
- 三头、嫁接、冬眠、蓄势、盲转、断轴状态正常。
- 同一阵容重复刷新不重新创建全部网格。

### 降级开关

```text
Beast 功能位关闭
    → 恢复原版角色变形

Low
    → 保留关节修复和特殊挂点修复
    → 降低动态视差幅度
```

---

# P3：夫诸真灵精细立体化试点

## P3.1 目标

以夫诸为首个精细分层真灵，验证原有完整水墨立绘可以升级为具有空间感和独立动作的角色。

## P3.2 前置依赖

P2 公共网格、关节权重和动态挂点通过验收。

## P3.3 涉及模块

```text
godot/scenes/battle/beast_rig.gd
godot/scenes/battle/ink_rig_layers.gd
godot/presentation/fx/synth_choreographer.gd
godot/presentation/fx/attack_choreographer.gd
godot/data/depth_visuals.json
godot/assets/depth/spirits/fuzhu/
```

## P3.4 原始美术

当前夫诸原画：

```text
godot/assets/art/spirits/fuzhu.webp
768 × 512
```

必须保留该文件，作为以下用途：

- 旧版渲染回退。
- 图鉴展示。
- 残影轮廓。
- 分层重组视觉对照。
- 低画质模式。

---

## P3.5 夫诸拆图任务

| 图层 | 建议深度 | 动作 |
|---|---:|---|
| 远侧尾羽 | -42 | 延迟波动 |
| 远侧鹿角 | -30 | 随头部轻微转向 |
| 远侧四肢 | -22 | 踏步 |
| 主躯干 | 0 | 胸腹呼吸 |
| 颈部 | +8 | 抬头、蓄力 |
| 近侧四肢 | +14 | 前蹄抬起 |
| 近侧尾羽 | +18 | 独立甩动 |
| 头部 | +28 | 转头、低头 |
| 近侧鹿角 | +40 | 向镜头展开 |
| 金饰 | +46 | 惯性摆动 |
| 水灵气场 | 独立前后层 | 元素流动 |

母图重组后，应在标准静止姿态下尽量复现当前夫诸的完整轮廓。

需要补画：

- 鹿角遮挡的头部。
- 躯干遮挡的后腿。
- 颈部与胸部交界。
- 尾羽根部。
- 金饰后方的毛发。

---

## P3.6 分层配置格式

建议：

```json
{
  "spirits": {
    "fuzhu": {
      "sourceSize": [768, 512],
      "targetSize": [560, 360],
      "basePivot": [384, 512],
      "layers": [
        {
          "id": "body",
          "texture": "body.png",
          "parent": "root",
          "sourceRect": [0, 0, 768, 512],
          "pivot": [384, 512],
          "depthZ": 0,
          "order": 30,
          "grid": [12, 8],
          "outlineMode": 1
        },
        {
          "id": "head",
          "texture": "head.png",
          "parent": "neck",
          "depthZ": 28,
          "order": 60,
          "grid": [8, 6],
          "outlineMode": 1
        }
      ]
    }
  }
}
```

以上为字段格式示例。实际 `sourceRect`、`pivot` 和挂点坐标由完成后的切图记录提供。

所有必要字段在加载时校验。

### 母图坐标映射

设母图尺寸为 \(W,H\)，绘制目标为 \(T_w,T_h\)。

\[
s=\min(T_w/W,T_h/H)
\]

所有分层共用同一缩放系数。

切图原始位置为 `(cropX, cropY)`，则其在角色局部空间的位置由母图原点和裁剪矩形共同确定。

禁止把每张裁剪后的图独立缩放到与完整角色相同的目标尺寸。

---

## P3.7 分层装配接口

在 `InkRigLayers` 增加：

```gdscript
static func build(
    parent: Node2D,
    profile: Dictionary,
    material_factory: Callable
) -> Dictionary
```

返回：

```gdscript
{
    "root": root,
    "layers": layers,
    "materials": materials,
    "sockets": sockets,
    "meshes": meshes
}
```

构建步骤：

1. 检查配置文件。
2. 检查全部必需素材。
3. 建立独立图层节点。
4. 计算母图到角色的映射。
5. 按父子关系建立旋转中心。
6. 绑定部件材质与深度。
7. 设置绘制顺序。
8. 创建攻击挂点。
9. 整组构建成功后切换显示。

任意关键资源缺失时，回退至当前 `spirit_art()` 完整立绘。

### 防止重叠显示

```gdscript
if layered_ready:
    _build_layered_spirit(profile)
else:
    _build_whole_spirit(sp_tex)
```

不能同时显示完整夫诸和全部分层夫诸。

`BeastRig.spirit_art()` 的既有返回值和用途必须保持兼容。

---

## P3.8 夫诸动作设计

### 待机

建议周期为 2.8～4.5 秒。

- 胸部轻微起伏。
- 颈部与胸腹存在相位延迟。
- 鹿角产生微弱空间偏转。
- 尾羽采用不同频率的波动。
- 金饰随身体运动滞后。
- 四蹄固定于地面。

### 真灵合成

复用 `SynthChoreographer.summon()`。

完整演出可以沿用现有约 1.03 秒的时长。

| 时间 | 表现 |
|---|---|
| 0～15% | 背景压暗，后方水墨聚集 |
| 15～35% | 躯干和远侧四肢显现 |
| 35～55% | 尾羽及颈部展开 |
| 55～72% | 鹿角由远及近显形 |
| 72～88% | 金饰、水光和前景飞白爆发 |
| 88～100% | 落地、回弹、恢复待机 |

简约演出继续采用当前短时长逻辑。

### 攻击

保留水属性攻击规则及原有 `spawn_breaker()` 特效。

强化动作：

```text
前蹄后收
    ↓
颈部压低
    ↓
鹿角前倾
    ↓
躯干向前发力
    ↓
前蹄踏地
    ↓
水浪与墨迹向敌方爆发
    ↓
尾羽延迟甩动
    ↓
恢复原位
```

水浪发射位置应来自动态挂点。

### 验收标准

- 夫诸完整静止轮廓与现有原画保持一致。
- 近远鹿角具有明确前后关系。
- 尾羽和金饰运动有相位差。
- 合成、攻击、受击、护盾及失败溶解正常。
- 完整演出和简约演出均可运行。
- 关闭分层后恢复原始夫诸。
- 其他九尊真灵渲染不受影响。

### 降级开关

```text
Spirit 功能位关闭
    → 完整立绘

Medium
    → 支持合并部分远侧层、金饰层

Low
    → 原完整立绘 + 基础网格动画
```

---

# P4：战斗山水景深与镜头系统

## P4.1 目标

将当前平面山水背景升级为具备多层空间关系的动态战斗舞台。

## P4.2 前置依赖

P0 坐标和镜头参数已建立。

P2、P3 已提供角色动态挂点。

## P4.3 涉及文件

```text
godot/scenes/battle/ink_stage.gd
godot/presentation/camera_rig.gd
godot/scenes/battle/battle_scene.gd
godot/shaders/xuan_paper_grain.gdshader
godot/shaders/ink_fog_layer.gdshader
godot/assets/depth/stage/
```

---

## P4.4 背景美术拆分

当前 `mountains.png` 尺寸为 1254×1254，包含四条横向场景。

保留原图作为回退资源。

每卷建议重新制作以下图层。

| 图层 | 内容 | 建议位移倍率 |
|---|---|---:|
| Sky | 天空、日月、底色 | 0.08 |
| Far | 远山、云海 | 0.18 |
| Middle | 中景山体、松林 | 0.40 |
| Near | 近景断崖、岩石 | 0.70 |
| Ground | 战斗平台 | 1.00 |
| Foreground | 前景墨雾、碎石、树枝 | 1.15 |

每一层必须补画被前景遮挡的区域，避免移动时露出空洞。

### 安全边界

建议高画质母图按照不低于 2304×600 的有效舞台画布准备，保留水平和垂直扩展区域。

实际安全边界需要覆盖：

```text
最大镜头平移
+ 最大视差补偿
+ 旋转产生的四角位移
+ 缩放变化
+ 安全余量
```

同时校验 `expand` 模式下的宽屏和窄屏布局。

---

## P4.5 CameraRig 改造

保留：

```gdscript
trauma
max_offset
max_roll
push_offset
zoom_punch
target_node
```

新增：

```gdscript
var depth_pan := Vector2.ZERO
var target_pan := Vector2.ZERO

var view_yaw := 0.0
var view_pitch := 0.0

var focus_point := Vector2(960, 230)
```

推荐新增接口：

```gdscript
func set_look_target(
    normalized: Vector2
) -> void

func push_depth(
    amount: float,
    direction: Vector2
) -> void

func focus_actor(
    actor_position: Vector2,
    strength: float
) -> void

func clear_depth_motion() -> void
```

### 输入计算

```gdscript
var rect := get_viewport_rect()

var normalized := (
    get_viewport().get_mouse_position()
    / rect.size
) * 2.0 - Vector2.ONE

normalized = normalized.clamp(
    -Vector2.ONE,
    Vector2.ONE
)
```

鼠标观察方向需要平滑。

触屏设备没有持续鼠标位置时，使用待机微动、拉杆、合成和攻击事件驱动。

不增加强制陀螺仪依赖。

### 镜头动作建议

| 事件 | 缩放 | 额外表现 |
|---|---:|---|
| 常态待机 | 1.000 | 极轻微视差 |
| 听牌 | 1.005～1.012 | 背景轻度压暗 |
| 普通攻击 | 1.010～1.025 | 轻微方向推镜 |
| 真灵攻击 | 1.025～1.045 | 近景加速 |
| Boss 重击 | 1.030～1.055 | 震屏及反向回弹 |
| 收妖 | 1.020～1.040 | 聚焦敌方后复位 |

现有 `punch_zoom(.024)`、`punch_zoom(.034)` 等可以继续复用。

---

## P4.6 InkStage 改造

当前存在：

```gdscript
func set_parallax(offset_x: float) -> void
```

目前该方法主要修改单张山水原画的 `scroll`。

将其扩展为：

```gdscript
func set_depth_pan(pan: Vector2) -> void:
    for layer in _depth_layers:
        var node: Node2D = layer.node
        var ratio: float = layer.ratio

        node.position = (
            layer.base_position
            + pan * (ratio - 1.0)
        )
```

上述公式适用于舞台父节点已经应用了 `pan` 的情况。

如果 `StageWorld` 同时存在缩放和旋转，先将补偿量转换为父节点局部向量。

避免出现父节点移动一次、背景层再次叠加完整位移的问题。

### 保持现有功能

- `set_act()` 章节环境切换。
- `set_eclipse()` 烛阴昼夜。
- `set_spirit()` 元素光源。
- `set_dim()` 演出压暗。
- `flash_battle_light()` 局部战斗光。
- `InkStage.Footing` 地面接触阴影。

---

## P4.7 雾气优化

当前 `ink_fog_layer.gdshader` 包含多次 FBM 计算。

新增前后景雾气时，限制额外计算。

建议：

```glsl
uniform float depth_factor = 1.0;
uniform float wind_direction = 1.0;
uniform float layer_opacity = 1.0;
uniform int noise_octaves = 3;
```

| 画质 | 雾气层数 | 建议策略 |
|---|---:|---|
| High | 2 | 后层动态噪声，前层局部薄雾 |
| Medium | 1～2 | 降低噪声层级，前层使用贴图 |
| Low | 1 | 原有雾气或低成本贴图 |

前景雾气不得持续遮盖角色头部、意图、伤害数字和血条。

### 验收标准

- 四卷背景全部可回退。
- 镜头移动时远、中、近层存在明确差速。
- 地面与角色脚底坐标稳定。
- 最大震屏及缩放下没有背景露边。
- HUD 和造化轮不跟随世界镜头震动。
- 烛阴昼夜和元素召唤光保留。
- 鼠标移出窗口后镜头平稳归中。

### 降级

关闭 `Stage` 功能位，恢复原 `mountains.png` 及 `scroll` 逻辑。

---

# P5：饕餮 Boss 精细分层与空间攻击

## P5.1 目标

以现有敌方饕餮为试点，完成具有明显体积、独立上下颚、前爪扑击和吞噬表现的 Boss。

## P5.2 前置依赖

P3 分层角色装配和 P4 战斗空间完成。

## P5.3 涉及模块

```text
godot/scenes/battle/enemy_rig.gd
godot/scenes/battle/boss_drama.gd
godot/scenes/battle/ink_rig_layers.gd
godot/presentation/event_director.gd
godot/presentation/fx/attack_choreographer.gd
godot/assets/depth/foes/taotie/
```

---

## P5.4 当前 Boss 机制核查

现有饕餮配置：

```text
ID              taotie
基础生命        1450
身份            boss
主要特殊机制    吞噬锁定槽位
归还伤害配置    250
连续锁定配置    2
```

实际吞槽判定还受到战役回合、破招和剩余可用槽位等条件影响。

必须以 `ShanhaiBosses.finish_locks()` 输出的事件为准。

特别注意：

```text
seal + 吞槽      敌方饕餮吞噬槽位
seal + 归还      敌方饕餮归还槽位
devour           我方饕餮真灵吞盾事件
```

这三者不得混用。

现有饕餮没有独立的二阶切换规则。

本阶段不新增饕餮战斗二阶段。

已有其他 Boss 的 `stage` 事件继续正常兼容。

---

## P5.5 分层美术规范

当前敌方原画：

```text
godot/assets/art/foes/taotie.webp
512 × 512
```

建议分层：

| 图层 | 深度 | 动作作用 |
|---|---:|---|
| 后方鬃毛 | -38 | 波动、炸毛 |
| 远侧前爪 | -26 | 承重 |
| 后侧角 | -20 | 头部联动 |
| 主躯干 | 0 | 压缩、呼吸 |
| 肩甲 | +10 | 随攻击转动 |
| 头部 | +22 | 前探与咆哮 |
| 口腔暗部 | +24 | 吞噬空间 |
| 下颚 | +30 | 张合 |
| 近侧兽角 | +36 | 局部机械切片 |
| 近侧前爪 | +42 | 前扑 |
| 金属配饰 | +46 | 惯性摆动 |

必须补画张嘴时露出的口腔、牙根、面部遮挡和爪部连接区域。

近侧兽角及肩甲可使用 3～6 张局部切片。

---

## P5.6 EnemyRig 改造

当前使用：

```gdscript
var _mesh: Polygon2D
var _mat: ShaderMaterial
```

扩展：

```gdscript
var _layered := false

var _layer_nodes: Dictionary = {}

var _layer_materials: Array[ShaderMaterial] = []

var _attack_sockets: Dictionary = {}

var _jaw_open := 0.0

var _claw_reach := 0.0
```

### `set_enemy()` 改动

```text
读取 enemy_id
    ↓
检查是否为已捕获角色
    ↓
检查敌人结构和画质是否变化
    ↓
查询 foes 分层配置
    ↓
有完整素材则构建精细分层
    ↓
否则恢复原始立绘
```

同一敌人仅护盾、元素或状态变化时，不重复创建完整对象。

### 新增接口

```gdscript
func get_socket_world(kind: String) -> Vector2

func trigger_roar(power: float = 1.0) -> void

func trigger_swallow() -> void

func trigger_release() -> void

func set_jaw_open(value: float) -> void

func set_claw_reach(value: float) -> void

func has_valid_visual() -> bool
```

### 原有方法改造

| 方法 | 改造要求 |
|---|---|
| `trigger_windup()` | 低头、后压、张颚准备 |
| `perform_dash_strike()` | 前爪先行、躯干随后 |
| `trigger_hit()` | 全部有效材质同步闪白 |
| `trigger_break_shock()` | 头部后仰、护甲震动 |
| `play_capture_dissolve()` | 全部图层同步溶解 |
| `get_hit_center_world()` | 根据当前 Pivot 和受击挂点计算 |
| `_process()` | 更新局部姿态及关节运动 |

禁止只对 `_mat` 单一材质执行受击及溶解。

### 溶解统一

分层角色的所有图像应使用统一母图空间的噪声坐标。

建议新增：

```glsl
uniform vec4 parent_uv_rect =
    vec4(0.0, 0.0, 1.0, 1.0);
```

计算：

```glsl
vec2 parent_uv =
    parent_uv_rect.xy
    + UV * parent_uv_rect.zw;
```

将原有溶解噪声中的局部 `uv` 替换为统一母图 UV。

这样角色收妖时保持完整消散方向，避免各部件独立从中心碎裂。

---

## P5.7 吞槽演出

在 `EventDirector.play_events()` 的 `seal` 分支增加事件识别。

```gdscript
if str(final_state.get("enemyId", "")) == "taotie":
    match txt:
        "吞槽":
            enemy.trigger_swallow()
        "归还":
            enemy.trigger_release()
```

视觉过程建议：

```text
饕餮低头蓄力
    ↓
口腔暗部扩张
    ↓
獠牙与上下颚张开
    ↓
被吞噬槽位产生黑墨吸引轨迹
    ↓
墨迹进入口腔
    ↓
槽位显示封禁状态
    ↓
饕餮闭嘴回位
```

现有 `seal` 事件只携带文本时，不允许猜测具体槽位。

可以通过演出前后 `captive` 字典的 UID 差集识别新增和归还槽位，再结合 `reels[].slots[].uid` 查找轴索引。

如果存在多个变化且无法可靠区分事件顺序，使用通用吞噬演出，不错误指向某一轴。

### P5.8 验收标准

- 入场展示完整。
- 待机具有独立的头、爪、角、鬃毛运动。
- 攻击接触位置准确。
- 吞槽、归还、吞盾事件区分正确。
- 护盾和破盾特效正常。
- 收妖时所有部件同步消失。
- 已捕获角色不会因 UI 更新重新出现。
- 其他 22 个敌人保持可运行。
- 我方饕餮真灵不会错误加载敌方饕餮分层资源。

### 降级

关闭 `Boss` 功能位，使用当前 `DataDB.enemy_texture()` 完整原画。

---

# P6：立体战斗动作与水墨特效统一

## P6.1 目标

将独立的机关、异兽和场景立体化整合成完整战斗体验。

重点提升：

- 合成动作。
- 冲刺透视。
- 部位惯性。
- 近远特效遮挡。
- 接触反馈。
- 水墨冲击帧。
- 镜头推进和复位。

## P6.2 前置依赖

P1～P5 的试点对象全部实现。

## P6.3 涉及模块

```text
godot/presentation/event_director.gd
godot/presentation/hitstop_controller.gd
godot/presentation/fx/beat_scorer.gd
godot/presentation/fx/card_choreographer.gd
godot/presentation/fx/synth_choreographer.gd
godot/presentation/fx/attack_choreographer.gd
godot/scenes/battle/ink_vfx_canvas.gd
godot/scenes/battle/ink_dash.gd
godot/shaders/ink_smear_trail.gdshader
godot/shaders/ink_impact_frame.gdshader
godot/shaders/shockwave_distort.gdshader
```

---

## P6.4 保留原有动作时间轴

当前 `InkDash` 已有：

```gdscript
const COIL := .135
const CONTACT := COIL + 4.0 / 14.0
const RELEASE := CONTACT + .075
const FINISH := RELEASE + .31
```

约为：

| 动作节点 | 时间 |
|---|---:|
| 蓄力结束 | 135 ms |
| 接触 | 421 ms |
| 接触结束 | 496 ms |
| 动作结束 | 806 ms |

本次立体演出统一挂接到现有时间轴。

不得引入另一套与 `InkDash.elapsed` 独立推进的冲刺时钟。

---

## P6.5 增加虚拟前扑深度

在原冲刺状态基础上增加：

```gdscript
var depth_push := 0.0
var turn_amount := 0.0
```

示例：

```gdscript
func update_depth_pose() -> void:
    if elapsed < COIL:
        var u := elapsed / COIL
        depth_push = -0.04 * u
        turn_amount = -0.08 * u

    elif elapsed < CONTACT:
        var u := clampf(
            (elapsed - COIL) / (CONTACT - COIL),
            0.0,
            1.0
        )

        depth_push = lerpf(
            -0.04,
            0.14,
            smoothstep(0.0, 1.0, u)
        )

        turn_amount = lerpf(-0.08, 0.16, u)

    elif elapsed < RELEASE:
        depth_push = 0.14
        turn_amount = 0.16

    else:
        var u := smoothstep(
            RELEASE,
            FINISH,
            elapsed
        )

        depth_push = lerpf(0.14, 0.0, u)
        turn_amount = lerpf(0.16, 0.0, u)
```

`turn_amount` 为弧度。

`depth_push` 为额外视觉缩放的设计输入。

实际应用时应与已有 `dash.stretch`、弹簧缩放联合限幅，避免多个缩放叠加导致角色过大。

建议优先增强头部、前爪等前景部位，整身补充缩放控制在较小范围。

---

## P6.6 冲刺残影优化

当前 `InkDash._imprint()` 使用：

```gdscript
pivot.find_children("*", "Polygon2D", true, false)
```

复制全部 `Polygon2D`。

如果真灵或 Boss 拆成 12 个部件，四份残影可能额外生成约 48 个网格节点，三头和挂件还会继续增加。

必须改造。

### 建议方案

普通混成异兽：

- 残影只保留头、躯、尾等主要剪影。
- 忽略精细金饰和非核心附加层。

完整真灵及 Boss：

- 优先使用原始完整立绘作为残影代理。
- 需要时增加近侧翼或前爪的一层剪影。

每个实际残影建议：

```text
High        1～4 个主体网格
Medium      1～2 个主体网格
Low         1 个轮廓网格
```

原有四个残影采样时间点保持不变。

不得改变当前测试中对 `ghosts == 4` 和四个残影容器的检查。

高倍速过程中一次跨越多个采样点时，仍需正确补齐采样次数。

### 残影变形注意事项

当前复制 `polygon`、`uv` 和节点变换不会自动复制原角色 Shader 中的顶点变形结果。

因此需要选择：

- 使用完整剪影代理，以整体动作姿态近似。
- 对需要精确还原的主要部位，将采样时的视差顶点位移烘入残影网格。

不得假设复制原始顶点后自动获得 GPU 变形后的轮廓。

---

## P6.7 新增特效空间分层

建议在 `InkVfxCanvas` 增加：

```gdscript
enum EffectPlane {
    REAR,
    MAIN,
    FRONT,
    UI
}
```

提供统一父节点选择：

```gdscript
func effect_parent(plane: int) -> Node2D:
    match plane:
        EffectPlane.REAR:
            return _rear
        EffectPlane.FRONT:
            return _front
        EffectPlane.UI:
            return _ui
        _:
            return _main
```

改造以下接口，保留现有调用兼容性：

```gdscript
spawn_ribbon()
spawn_ink_splatter()
spawn_star()
spawn_spirit_array()
spawn_breaker()
spawn_orb_arc()
spawn_stamp_banner()
```

相关效果分层建议：

| 特效 | 空间 |
|---|---|
| 真灵阵法后半环 | REAR |
| 角色后方墨雾 | REAR |
| 火翼尾焰 | REAR |
| 主攻击刀光 | MAIN |
| 近侧水浪飞沫 | FRONT |
| 前爪击起碎石 | FRONT |
| 伤害数字 | FRONT |
| 转轮到异兽的飞行能量 | UI |
| 得分飞行轨迹 | UI |
| 收妖到图鉴轨迹 | UI |

当前部分特效通过 `position.y > 450` 判断是否属于 UI。

新增调用应显式传入目标空间，逐步替换这个位置判断，避免角色冲刺、镜头移动或窗口尺寸变化造成错误分层。

---

## P6.8 跨 CanvasLayer 坐标修正

重点修改四个编排器。

### `attack_choreographer.gd`

以下方法中的攻击起点、命中点需要统一。

```gdscript
play_player_strike()
cast()
impact()
play_enemy_hit()
play_victory_capture()
```

当前部分攻击起点在蓄力前计算。

立体化后需要在实际发射或接触时重新读取挂点。

```gdscript
var origin := vfx.to_local(
    beast.get_muzzle_world()
)
```

仅限双方处于同一个世界画布时使用。

进入 `UIEffects` 时，通过 `InkDepth.between()` 转换。

### `card_choreographer.gd`

- 手牌飞向滚轴时保持 UI 坐标。
- 手牌飞向角色时将角色挂点转换到 UI 特效层。
- 嫁接首尾连线使用世界特效层坐标。
- 角色被击退时，连线终点在需要跟随的阶段持续更新。

### `synth_choreographer.gd`

- 轴中心来自固定 UI 热区。
- 合成目标来自角色实际挂点。
- 飞行球在统一 UI 特效层绘制。
- 合成法阵保留世界坐标。

### `beat_scorer.gd`

- 攻盾倍率徽章的中心使用实际控件变换。
- 异兽得分起点统一转换到 UI 特效层。
- 保留原有节奏和计分顺序。

---

## P6.9 屏幕冲击帧与折射

现有 `InkVfxCanvas` 在 `CanvasLayer 5` 上使用冲击帧与屏幕折射。

继续保留：

```text
当前特效区域 1920 × 448
两帧黑白水墨冲击
原有墨色、飞白及红色锋芒
```

需要修正中心计算。

屏幕采样 Shader 使用 `SCREEN_UV` 时，传入的中心值必须与实际 Viewport 空间一致。

避免直接使用固定的 `1920×1080` 物理像素除法。

若冲击帧和折射同时启用，需要明确二者使用同一份屏幕快照还是串联处理。

Godot 2D 的多个屏幕读取 Shader 默认可能复用第一次屏幕拷贝。确实需要串联结果时，使用明确的 `BackBufferCopy` 边界并验证成本。[官方屏幕读取 Shader 文档](https://docs.godotengine.org/en/stable/tutorials/shaders/screen-reading_shaders.html)

---

## P6.10 顿帧兼容

保留 `HitstopController` 原有行为。

顿帧期间：

| 模块 | 行为 |
|---|---|
| 异兽动作 | 暂停 |
| 敌方动作 | 暂停 |
| 附属骨骼 | 暂停 |
| 角色材质时间 | 暂停 |
| 角色残影 | 随所属动作暂停 |
| 镜头震动 | 允许继续 |
| HUD | 继续 |
| 演出调度 | 继续 |
| 独立屏幕冲击帧 | 按既有定义执行 |

不要在角色 Shader 新增依赖全局 `TIME` 的关节运动。

继续使用现有 `time_sec` 由 GDScript 驱动，确保暂停、回放和截图可控制。

### P6.11 验收标准

- 所有攻击保持原命中时间。
- 冲刺开始、接触、释放及回位正确。
- 残影数量符合原测试。
- 重击冲击帧播放正常。
- 1×、1.5×、2×、4× 和点击加速均无卡死。
- 顿帧时角色部件没有独立漂移。
- 战斗结算后镜头复位。
- 卡牌、合成、收妖飞行轨迹首尾准确。
- 连续 50 次攻击后无持续增长的残影或临时节点。

### 降级

关闭 `Effects` 功能位，恢复现有特效和原有冲刺表现。

保留必要的坐标正确性修复。

---

# P7：性能优化、全量推广与最终验收

## P7.1 目标

完成试点验收、质量分级、性能优化、全量角色推广及正式发布前回归。

## P7.2 前置依赖

P0～P6 所有试点功能完成。

首轮试点必须先验收，再批量扩展其他美术资源。

---

## P7.3 真灵推广顺序

| 顺序 | 真灵 | 重点技术 |
|---|---|---|
| 1 | 夫诸 | 已完成试点，鹿角、尾羽、颈部 |
| 2 | 应龙 | 多段龙身、龙须、龙角 |
| 3 | 凤凰 | 双翼、尾羽、多层火势 |
| 4 | 九尾狐 | 九条独立尾部、前后穿插 |
| 5 | 玄武 | 龟甲厚度、蛇身环绕 |
| 6 | 饕餮 | 上下颚、吞盾、前爪 |
| 7 | 毕方 | 独足平衡、羽翼扑击 |
| 8 | 穷奇 | 兽翼、獠牙、近身扑击 |
| 9 | 白泽 | 毛发、神纹、漂浮 |
| 10 | 麒麟 | 鳞片、角、火焰鬃毛 |

## P7.4 Boss 推广顺序

| Boss | 重点表现 |
|---|---|
| 饕餮 | 吞槽、张颚、前爪 |
| 刑天 | 武器、躯干、阶段变化 |
| 穷奇 | 翼部和突进 |
| 陆吾 | 多尾及攻击节奏 |
| 共工 | 水势及身体扭转 |
| 烛阴 | 长躯、昼夜联动 |
| 混沌 | 镜像、异变和阶段演出 |

其他普通敌方异兽首先保留完整立绘回退方案，依据视觉收益逐步增加关键部件分层。

---

## P7.5 五种造化轮推广

优先复用青铜古轮已经验证的机械结构。

| 机型 | 美术方向 |
|---|---|
| 青铜古轮 | 商周青铜、饕餮纹、赤漆 |
| `fox` | 狐纹、灵玉、魅影 |
| 昆仑精铸 | 冷银、昆仑玉、精密机关 |
| `abyss` | 墨渊、暗金、幽光 |
| `sky` | 天机、云纹、金色神印 |

每种机型继续使用原有 `DataDB.machines` 中的名称和玩法参数。

不要为每种机型复制一份 `SlotMachine` 实现。

机型差异通过纹理、颜色、切片配置以及必要的显示参数实现。

---

## P7.6 性能专项优化

按以下顺序处理。

### 第一优先级

1. 减少透明切片的覆盖面积。
2. 降低重复描边采样。
3. 避免重复创建角色网格。
4. 避免重复创建 ShaderMaterial。
5. 保留滚轴和手牌的按需刷新。
6. 限制残影复制数量。
7. 避免 UI 更新触发整个立体化系统重建。

### 第二优先级

1. 按机型和角色缓存视觉配置。
2. 对频繁复用的机械切片使用图集。
3. 静止层不重复调用 `queue_redraw()`。
4. 禁用不可见层的独立动画。
5. 减少大面积动态噪声。
6. 合并相同材质的绘制。

### 第三优先级

若前两项完成后性能仍不达标，再评估：

- 预烘焙复杂浮雕。
- 降低远侧部件网格密度。
- 使用多角度预渲染图集。
- 用合并剪影替代复杂残影。
- 对较多同构机械零件使用 MultiMesh。

不在未实测性能瓶颈前引入复杂批处理框架。

### P7.7 验收标准

- 试点全部完成。
- 已正式交付的 10 尊真灵和 7 个 Boss 分层资源均通过完整性校验。
- 五种造化轮均完成适配或经明确版本范围允许保留兼容回退。
- 四卷山水均可正常运行。
- 高中低画质及原版开关正常。
- 全量自动化回归通过。
- GPU 实机性能达到预算。
- Windows 导出包完整。
- 所有降级路径均可独立使用。

---

# 第十部分 先行试点闭环

## 10.1 第一批必须完成的四个对象

在正式批量制作资源之前，只实施以下对象。

| 对象 | 测试内容 |
|---|---|
| 青铜古轮 | 机械切片、滚轴投影、拉杆、锁魂钉 |
| 五轴混成兽 | 关节固定、立体视差、五部位联动 |
| 夫诸 | 真灵分层、鹿角、尾羽、水浪攻击 |
| 饕餮 Boss | 张颚、前爪、吞槽、收妖 |

建议场景先使用南山卷，其他三卷进入兼容性检查。

---

## 10.2 五轴混成兽试点配置

沿用当前 `capture_shots.gd` 中的五个部件 ID。

```gdscript
var parts := [
    "qiongqiHead",
    "dragon",
    "thunderTail",
    "plume",
    "thunder"
]
```

对应：

```text
穷奇凶首
腾云蛟躯
雷尾
金翎
惊蛰
```

现有 `_make_5reel_12card_battle()` 使用的机型是 `kunlun`。

本次必须新增专门的青铜五轴测试场景，实际通过：

```gdscript
ShanhaiJourney.create_journey({
    "mode": "campaign",
    "seed": 777,
    "machineId": "bronze"
})
```

创建初始状态，然后再补齐五个轴和测试用手牌。

不能直接修改旧测试场景的 `machineId` 字段来模拟青铜古轮，因为不同机型初始槽位、生命、抽牌等参数存在差异。

---

## 10.3 试点验收流程

### 场景 A：机械操作

```text
进入青铜古轮战斗
    ↓
观察机关左右偏转
    ↓
拉下拉杆
    ↓
滚轴高速旋转
    ↓
逐轴停止
    ↓
锁魂钉插入
    ↓
拨云、重转或定轴
    ↓
五轴结果与规则一致
```

### 场景 B：异兽拼装

```text
首次落轴
    ↓
头部有重量地装入
    ↓
躯体回弹
    ↓
雷尾甩动
    ↓
金翎展开
    ↓
惊蛰气场从后方显现
    ↓
观察角度变化
    ↓
出击和复位
```

当前 `EventDirector` 已存在：

```gdscript
slot_machine.drum_stopped.connect(
    beast.trigger_assemble
)
```

保留该链路。

若希望停轴瞬间就换成对应的新部件，需要增加独立的表现快照，通过各段 `land` 事件和 `_stops()` 获取当前演出槽位。

禁止直接把最终战斗状态提前覆盖到每一个中间停轴阶段。

### 场景 C：真灵召唤

使用现有配方：

```text
fuzhuHead / deer
horse
fish
```

流程：

```text
三个部位满足古方
    ↓
真灵判定
    ↓
原混成异兽消散
    ↓
夫诸分层出现
    ↓
鹿角和尾羽展开
    ↓
夫诸踏地释放水浪
    ↓
攻击结算
```

### 场景 D：饕餮 Boss

```text
Boss 入场
    ↓
玩家锁定槽位
    ↓
触发真实吞槽条件
    ↓
饕餮张嘴吞噬
    ↓
槽位正确封禁
    ↓
玩家累计伤害达到归还条件
    ↓
饕餮归还
    ↓
击败并收妖
    ↓
所有分层消散
```

实际战斗规则与测试夹具分开。

专项截图可以构建指定姿态，完整回归必须使用真实 `ShanhaiCombatReducer.reduce()` 输出。

---

## 10.4 试点完成门槛

以下任意一项失败，暂停批量制作剩余真灵和 Boss，先修复公共方案。

- 青铜机关未产生可辨认厚度。
- 角色分层出现明显纸片割裂。
- 关节发生脱离。
- 原画轮廓和水墨质感明显劣化。
- 交互热区偏移。
- 战斗结果发生变化。
- 攻击演出卡死或无法回位。
- 高画质新增 GPU 成本持续超过预算。
- 低画质回退不可用。

---

# 第十一部分 自动化测试与验证

## 11.1 已有测试保留

现有工程具备：

```text
godot/tests/run_golden.gd
godot/tests/run_golden.tscn
godot/tests/golden_replays.json

godot/tests/capture_shots.gd
godot/tests/capture_shots.tscn
```

现有黄金数据静态核查结果：

| 内容 | 数量 |
|---|---:|
| RNG 测试向量 | 5 |
| 战斗场景 | 25 |
| 战斗动作步骤 | 90 |
| 按当前脚本计算的预期检查计数 | 405 |
| 现有截图场景 | 14 |

405 是依据现有测试数据和计数逻辑计算出的预期值，本次没有执行测试。

---

## 11.2 基础测试命令

以下命令供后续开发人员在实施阶段运行。

在仓库根目录执行。

### 步骤 1：导入资源

```bash
godot --headless --path godot --import
```

### 步骤 2：黄金回放测试

```bash
godot --headless --path godot \
  res://tests/run_golden.tscn
```

预期：

```text
GOLDEN REPLAY RESULT: 405 checks, 0 failures
```

使用 `.tscn` 入口运行现有继承 `Node` 的测试脚本。

禁止通过重新生成黄金数据的方式消除本次改造造成的差异。

### 步骤 3：无头场景检查

```bash
godot --headless --path godot \
  res://tests/capture_shots.tscn
```

当前原始脚本预期：

```text
CAPTURE RESULT: 14 headless scene checks, 0 failures
```

### 步骤 4：GPU 截图验证

```bash
godot --path godot \
  --rendering-method forward_plus \
  --resolution 1920x1080 \
  res://tests/capture_shots.tscn
```

确认实际帧缓冲分辨率和截图结果。

Godot 的资源导入、渲染器和帧率测试参数应使用安装版本支持的命令行选项。[Godot 命令行官方文档](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html)

---

## 11.3 改造 `capture_shots.gd`

当前脚本最终存在固定断言：

```gdscript
_count == 14
```

新增截图用例后，必须按测试套件分别计算预期数量。

新增自定义启动参数：

```text
--suite=base
--suite=depth
--suite=all

--depth-quality=off
--depth-quality=low
--depth-quality=medium
--depth-quality=high

--out=指定测试输出目录
--no-save
```

通过以下接口读取：

```gdscript
OS.get_cmdline_user_args()
```

保留无附加参数时原有 14 项基准行为。

使用示例：

```bash
godot --headless --path godot \
  res://tests/capture_shots.tscn \
  -- --suite=depth --depth-quality=high --no-save
```

新增参数需要在 P0 和后续测试代码中实现。

---

## 11.4 新增截图测试矩阵

建议新增 24 个专用场景。

| 编号 | 文件名 | 检查重点 |
|---|---|---|
| 15 | `15_bronze_front.png` | 青铜古轮正视图 |
| 16 | `16_bronze_left.png` | 向左偏转 |
| 17 | `17_bronze_right.png` | 向右偏转 |
| 18 | `18_bronze_lever.png` | 拉杆最大行程 |
| 19 | `19_bronze_spinning.png` | 高速旋转 |
| 20 | `20_bronze_lock.png` | 锁魂钉 |
| 21 | `21_bronze_five.png` | 青铜五轴 |
| 22 | `22_beast_neutral.png` | 混成兽标准姿态 |
| 23 | `23_beast_left.png` | 左偏视差 |
| 24 | `24_beast_right.png` | 右偏视差 |
| 25 | `25_beast_assemble.png` | 五轴装配 |
| 26 | `26_beast_dash.png` | 冲刺接触 |
| 27 | `27_beast_graft.png` | 三头和嫁接 |
| 28 | `28_rock_attachment.png` | 顽石接缝 |
| 29 | `29_kuiniu_attachment.png` | 夔牛足挂点 |
| 30 | `30_fuzhu_layers.png` | 夫诸分层 |
| 31 | `31_fuzhu_summon.png` | 夫诸召唤 |
| 32 | `32_fuzhu_strike.png` | 夫诸攻击 |
| 33 | `33_taotie_idle.png` | 饕餮待机 |
| 34 | `34_taotie_swallow.png` | 饕餮吞噬 |
| 35 | `35_taotie_capture.png` | 饕餮收妖 |
| 36 | `36_stage_pan_left.png` | 远近景左移 |
| 37 | `37_stage_pan_right.png` | 远近景右移 |
| 38 | `38_depth_low.png` | 低画质回退 |

全部套件预期至少 38 个测试场景。

另外增加四卷背景、其他机型和每个资产的参数化检查，不要求每项都成为独立的固定编号截图。

---

## 11.5 确定性截图要求

当前 `capture_shots.gd` 已有：

```gdscript
_step()
_tick()
_wait_frames()
_save_shot()
```

固定步长截图机制应继续保留。

但还需要处理以下变量：

- `BeastRig._rng.randomize()`。
- `EnemyRig._rng.randomize()`。
- 鼠标实时位置。
- 角色随机待机动作。
- 动态视差输入。
- 窗口初始状态。
- 合成演出首次观看标记。
- 非固定的测试时间。

测试模式下为每个角色指定固定种子。

```gdscript
_rng.seed = 20261226
```

仅作用于视觉随机数生成器。

不得修改 `ShanhaiRng` 及战斗种子。

新增测试接口：

```gdscript
func set_test_view(
    yaw_deg: float,
    pitch_deg: float
) -> void

func set_test_pose(
    pose: String,
    progress: float
) -> void
```

分析稳定姿态时，禁止真实鼠标输入覆盖测试视角。

### 现有测试兼容修复

现有 `_exercise()` 包含：

```gdscript
bs.enemy._mesh != null
```

分层 Boss 改造后不能继续把单一 `_mesh` 作为唯一的可用视觉判断。

替换为：

```gdscript
_check(
    bs.enemy.has_valid_visual(),
    "Missing enemy visual " + str(id)
)
```

同时新增：

- 完整立绘回退检查。
- 精细分层必要部件检查。
- 所有关键部件实际可见检查。
- 分层材质与纹理有效性检查。

不得简单删除原有断言。

---

## 11.6 接缝离线检查

新增：

```text
scripts/check-godot-depth.mjs
```

依赖现有：

```javascript
import sharp from 'sharp'
```

读取：

```text
godot/data/parts.json
godot/data/pose_spec.json
godot/data/depth_visuals.json
godot/assets/art/parts/
godot/assets/inlays/
```

### 检查流程

1. 读取所有躯干和尾部的原始 Alpha。
2. 使用 Godot 中相同的骨架选择规则。
3. 采用相同的目标尺寸和等比缩放。
4. 应用相同挂点坐标。
5. 计算原始覆盖区域。
6. 模拟深度偏转。
7. 模拟关节固定权重。
8. 模拟尾部旋转。
9. 输出每组连接的有效重叠面积和最大间隙。
10. 输出失败组合及定位信息。

### 参数矩阵

```text
透明阈值
64 / 128 / 192

视角
-12° / -8° / 0° / 8° / 12°

关节状态
默认 / 待机最大 / 受击 / 蓄力 / 装配

视差幅度
0 / 4 / 8 / 12 px
```

应优先使用网格顶点三角形投影和逆向采样复现变形。

单纯对原图逐像素平移只能作为初步筛查。

### 验收规则

- 普通实体连接不得出现新增完全断开。
- 顽石修复组在基准姿态达到指定重叠要求。
- 足饰单独检查与脚部锚点及基础尾巴的连接。
- 设计为悬浮的元素气场不进行实体连接判定。
- 对有意留白的特殊造型记录明确的视觉配置。
- 不允许建立无依据的大范围忽略列表。

运行示例：

```bash
node scripts/check-godot-depth.mjs \
  --suite=attachments
```

---

# 第十二部分 实时性能验证

## 12.1 独立性能测试入口

新增：

```text
godot/tests/depth_bench.gd
godot/tests/depth_bench.tscn
```

当前 `capture_shots.gd` 使用暂停场景和手动固定时间推进，适合截图和几何检查。

真实性能必须在正常运行状态下采集。

禁止用手动 `_step()` 的耗时冒充实际游戏帧时间。

---

## 12.2 性能采集实现

参考骨架：

```gdscript
extends Node

var frame_times := PackedFloat64Array()
var draw_calls := PackedInt32Array()
var gpu_times := PackedFloat64Array()

var _last_usec := 0
var _measuring := false


func _ready() -> void:
    var rid := get_viewport().get_viewport_rid()

    RenderingServer.viewport_set_measure_render_time(
        rid,
        true
    )


func begin_measure() -> void:
    frame_times.clear()
    draw_calls.clear()
    gpu_times.clear()

    _last_usec = Time.get_ticks_usec()
    _measuring = true


func _process(_delta: float) -> void:
    if not _measuring:
        return

    var now := Time.get_ticks_usec()

    frame_times.append(
        float(now - _last_usec) / 1000.0
    )

    _last_usec = now

    draw_calls.append(
        int(Performance.get_monitor(
            Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME
        ))
    )

    var rid := get_viewport().get_viewport_rid()

    gpu_times.append(
        RenderingServer
        .viewport_get_measured_render_time_gpu(rid)
    )
```

还需记录：

```text
CPU 渲染时间
主线程帧时间
GPU 时间
绘制调用次数
纹理内存
显存变化
节点数量
有效滚轴刷新次数
活动残影数量
```

Godot 的 Viewport 渲染计时需要显式开启。单独获取主 Viewport 的 GPU 时间不能完整覆盖其他正在渲染的 SubViewport，应额外采集活跃子视口并结合 GPU 分析器核对。[RenderingServer 官方文档](https://docs.godotengine.org/en/stable/classes/class_renderingserver.html)

若当前后端不支持有效 GPU 时间读取，报告标记为不可用，不得将零值记录为通过。

---

## 12.3 测试场景

| 场景 | 测试时长或次数 |
|---|---:|
| 三轴夫诸待机 | 30 秒 |
| 五轴混成兽、12 张手牌待机 | 30 秒 |
| 连续转轮 | 30 次 |
| 连续锁定解锁 | 30 次 |
| 拨云、定轴、重转 | 各 20 次 |
| 夫诸完整召唤 | 20 次 |
| 混成兽冲刺 | 50 次 |
| 饕餮吞槽 | 20 次 |
| Boss 攻击和破盾 | 30 次 |
| 收妖溶解 | 20 次 |
| 四倍速及连续加速 | 60 秒 |
| 战斗场景连续切换 | 30 次 |

### 测试方式

1. 先完成资源导入及 Shader 首次编译。
2. 每个场景预热至少 5 秒。
3. 禁用垂直同步进行吞吐性能采集。
4. 另跑一轮开启垂直同步的真实体验测试。
5. 相同设备分别运行 Off、Low、Medium、High。
6. 每组至少重复三次。
7. 报告中同时记录中位数和最差一次结果。

命令示例：

```bash
godot --path godot \
  --rendering-method forward_plus \
  --resolution 1920x1080 \
  --disable-vsync \
  --max-fps 0 \
  res://tests/depth_bench.tscn \
  -- --depth-quality=high --no-save
```

---

## 12.4 输出报告

建议输出：

```text
场景名称
引擎版本
渲染器
操作系统
GPU
分辨率
画质
样本帧数
平均帧时间
P50
P95
P99
最大帧时间
超过 33.3 ms 帧数
超过 50 ms 帧数
Draw Call 平均值
Draw Call 峰值
GPU P95
纹理内存峰值
节点峰值
测试结束节点数
```

百分位使用排序后的真实帧时间样本计算。

不只记录平均 FPS。

---

# 第十三部分 交互与玩法回归清单

## 13.1 转轮交互

- [ ] 三轴正常启动与停止。
- [ ] 四轴正常启动与停止。
- [ ] 五轴正常启动与停止。
- [ ] 鼠标点击拉杆只转一次。
- [ ] 不完整下拉不启动。
- [ ] 完整下拉正确启动。
- [ ] 拉杆自动回弹。
- [ ] 空格转轮正常。
- [ ] 锁定轴不会意外旋转。
- [ ] 断轴不参与正常转动。
- [ ] 盲转表现正确。
- [ ] 多次连续转轮停轴结果正确。
- [ ] 同一零件 ID 的不同附魔槽位不混淆。
- [ ] 停轮信号和音效不重复。

## 13.2 手牌交互

- [ ] 1～12 张手牌布局正常。
- [ ] 悬停放大正常。
- [ ] 手牌拖拽到轴的识别正确。
- [ ] 点击卡牌再点击目标轴正确。
- [ ] 拨云方向选择弹窗正确。
- [ ] 定轴槽位选择正确。
- [ ] 三头、嫁接、蓄势状态正确。
- [ ] 取消目标和撤回正确。
- [ ] 立体偏转时点击区域不漂移。
- [ ] 键盘快捷键正常。

## 13.3 异兽与战斗

- [ ] 普通混成异兽正确显示。
- [ ] 95 种部件纹理全部可用。
- [ ] 10 尊真灵全部可用。
- [ ] 23 个敌人全部可用。
- [ ] 真灵与普通阵容反复切换无残留。
- [ ] 断首、盲转、百搭状态正确。
- [ ] 足饰和尾部语义正确。
- [ ] 护盾生成、受击、破碎正确。
- [ ] 近战和远程攻击起点正确。
- [ ] 角色冲刺结束后回位。
- [ ] 角色死亡和收妖完整消失。
- [ ] Boss 机制与原始事件一致。
- [ ] 战斗结束可以正常进入下一场景。

## 13.4 分辨率和画布

至少验证：

```text
1280 × 720
1600 × 900
1920 × 1080
2560 × 1440
2560 × 1080
窗口动态缩放
```

若后续发布移动端，增加实际移动设备和 Compatibility 或 Mobile 渲染器测试。

当前 Windows 导出结果不能直接作为移动端兼容证明。

---

# 第十四部分 重点风险与避坑清单

| 风险 | 可能原因 | 处理方案 |
|---|---|---|
| 异兽旋转后像纸片 | 缺少侧面信息 | 限制角度、拆层、补画三分之四侧面 |
| 切片出现阶梯感 | 截面不足或层距过大 | 增加局部截面、连续侧壁、限制偏角 |
| 金属边缘闪烁 | 亚像素采样、切片间隙 | 保护边、区域裁剪、连续侧壁 |
| 机械纹理重复 | 多层重复使用完整正面 | 中间层仅提供截面和侧面 |
| 异兽出现多重黑线 | 每层独立描边 | 内层减弱描边、外轮廓保留 |
| 角色关节断开 | 直接移动整张部位图 | 关节加权固定 |
| 尾部脱离 | 原始重叠不足 | 顽石覆盖表、足饰分离 |
| 足底滑动 | 顶点形变影响脚部 | 地面权重、足部锚点、共同根节点 |
| 卡牌飞行起点偏移 | 跨画布坐标混用 | 统一 Viewport 转换 |
| 伤害数字位置错误 | 固定全局偏移 | 动态受击挂点 |
| 机关点击热区漂移 | Control 与视觉一起变换 | 固定命中层、视觉层单独位移 |
| 上下轴文字错位 | 改变圆柱中心采样 | 保留当前中心投影关系 |
| 透明层顺序错误 | 动态排序不稳定 | 固定绘制顺序及有限相对层级 |
| Boss 部件穿插 | 父子关系与遮挡顺序冲突 | 明确静态绘制顺序和特殊姿态 |
| 残影数量暴涨 | 复制全部分层网格 | 使用完整剪影代理和主体网格 |
| 合成出现卡顿 | 首次加载多张纹理 | 战斗准备阶段预加载必要试点素材 |
| GPU 过绘严重 | 多层大面积透明图 | 局部裁图、裁剪、合并和分级 |
| Shader 成本暴涨 | 每层八方向描边 | 按部位和质量分级采样 |
| 角色闪白不同步 | 只操作单个材质 | 统一材质集合 |
| 收妖碎片残留 | 局部 UV 溶解不同步 | 统一母图 UV 和整体状态管理 |
| 背景移动露出空洞 | 被遮挡区域未补画 | 扩边、补画、最大位移验证 |
| 震屏导致角色抖散 | 高频振动传递到各个局部层 | 低频视差与整体震动分离 |
| 四倍速动作跳过 | 新动作采用独立计时器 | 使用现有动作时间轴 |
| 顿帧时仍在运动 | Shader 使用全局 TIME | 使用角色局部时间 |
| 重复刷新内存增长 | 未释放旧网格和 Tween | 结构签名、统一清理、节点数量测试 |
| 重新导出丢失配置 | 修改自动生成的 JSON | 独立维护 `depth_visuals.json` |
| 测试污染玩家进度 | 测试中触发存档操作 | 测试运行时存档隔离 |
| 低画质无法回退 | 新旧渲染相互依赖 | 保留完整原画与独立功能位 |

---

# 第十五部分 项目交付与版本管理要求

## 15.1 建议阶段提交

正式实施时建议每阶段独立提交，便于定位问题及回退。

```text
P0 建立统一深度投影、质量配置、坐标转换与测试基线

P1 完成青铜古轮精灵堆叠、浮雕和机械空间反馈

P2 完成五轴异兽关节加权网格与特殊挂点修复

P3 完成夫诸真灵精细分层和召唤攻击演出

P4 完成四卷山水多层视差与镜头联动

P5 完成饕餮 Boss 立体分层、吞槽和收妖演出

P6 完成战斗纵深动作、水墨特效与跨画布轨迹

P7 完成画质降级、性能优化、全量推广和最终回归
```

当前工程中的 Godot 目录和配套脚本应先纳入开发人员的基准版本管理范围，避免恢复时丢失尚未提交的已有工作。

---

## 15.2 推荐验收资料目录

正式实施完成后，建议沉淀：

```text
docs/Godot-v2.1立体化/
├── README.md
├── 技术实现说明.md
├── 美术切图规范.md
├── 关节与视差参数表.md
├── 24组低重叠修复报告.md
├── 性能基线与对照报告.md
├── 功能回归报告.md
├── 风险与降级说明.md
│
├── 截图/
│   ├── 原版/
│   ├── 高画质/
│   ├── 中画质/
│   ├── 低画质/
│   └── 局部对照/
│
└── 性能数据/
    ├── baseline.json
    ├── high.json
    ├── medium.json
    └── low.json
```

---

## 15.3 预计工作量

以下为具备 Godot、Shader 和角色美术处理能力的团队初步估算。

| 阶段 | 开发工作量 | 美术工作量 |
|---|---:|---:|
| P0 | 1～2 人日 | — |
| P1 | 3～5 人日 | 2～4 人日 |
| P2 | 4～6 人日 | 1～3 人日 |
| P3 | 3～5 人日 | 2～5 人日 |
| P4 | 2～4 人日 | 3～6 人日 |
| P5 | 3～5 人日 | 2～5 人日 |
| P6 | 3～5 人日 | 1～3 人日 |
| P7 试点性能与回归 | 3～5 人日 | 1～2 人日 |
| **试点合计** | **22～37 人日** | **12～28 人日** |

其余真灵、Boss 和机型的批量制作工时需要在夫诸及饕餮试点完成后，依据单个角色的实际切图、补画和动作制作成本重新评估。

AI 辅助能够缩短部分编码和美术生产时间，动态接缝、透明遮挡和水墨风格仍需逐项实际验证。

---

# 第十六部分 可直接交给 AI 编程代理的执行指令

以下内容可以与本任务书一起作为开发代理的总指令。

```text
你是本项目的 Godot 4.8 主程、技术美术与图形渲染工程师。

请依据《山海造化轮 Godot 水墨国漫 2.5D 立体化重制
工程任务书》完成后续开发。

项目目录：
/Users/a1234/project/game_dev/shanhaijing/

Godot 工程目录：
/Users/a1234/project/game_dev/shanhaijing/godot/

一、核心目标

1. 使用 Sprite Stacking 实现青铜造化轮机械厚度。
2. 保留现有圆柱滚轴投影、转轮逻辑和交互行为。
3. 使用分层立绘、Polygon2D 和关节加权网格实现异兽立体动画。
4. 完成真灵和 Boss 精细分层。
5. 完成山水多层视差与战斗运镜。
6. 保持水墨国漫、重墨轮廓、矿彩和手绘动画风格。
7. 保持现有玩法、战斗规则、随机结果和存档兼容。

二、实施顺序

严格按照 P0、P1、P2、P3、P4、P5、P6、P7 推进。

各阶段先核对现有实现，再进行最小必要改造。

先完成以下试点对象：

青铜古轮 bronze

五轴混成异兽：
qiongqiHead
dragon
thunderTail
plume
thunder

夫诸真灵 fuzhu

敌方饕餮 Boss taotie

试点未通过前，不批量改造全部角色和机型。

三、工程限制

1. 不修改战斗规则及 RNG。
2. 不重写当前战斗结算系统。
3. 不重新生成黄金回放覆盖失败结果。
4. 不覆盖或删除现有完整原画。
5. 新增资源放入 godot/assets/depth/。
6. 新增视觉配置放入 godot/data/depth_visuals.json。
7. 不为每张切片创建 SubViewport。
8. 不为每帧动画重复创建全部网格和材质。
9. 不允许角色关节整体平移导致脱节。
10. 不允许视觉透视影响 UI 命中。
11. 不允许改变当前演出事件顺序。
12. 保留原版渲染回退能力。
13. 所有新增功能支持独立开关。
14. 不引入没有明确必要性的第三方依赖。
15. 禁止用复制同一张完整原画几十次的方法冒充精灵堆叠。

四、专项修复

必须解决全部 625 组躯干与尾部连接的回归问题。

优先修复 19 组 rock 和 5 组 kuiniu 低重叠组合。

kuiniu 需要区分战斗尾轴和美术足部装备挂点。

按任务书实现尾部固定区与自由区加权位移。

检查首部、翼部、断轴、盲转、嫁接和三头等特殊状态。

五、测试要求

保留并执行：

godot/tests/run_golden.tscn
godot/tests/capture_shots.tscn

增加：

关节组合自动检查
立体化专项截图
高、中、低画质对照
实时帧率与 GPU 测试
连续战斗稳定性测试
Windows 导出包验证

每个阶段必须执行对应测试。

发现问题后定位和修复，再继续后续阶段。

测试过程隔离玩家存档。

不能只依据代码编译成功就宣布完成。
不能以无头测试替代真实 GPU 视觉验收。
不能以平均 FPS 替代帧时间和长帧检查。
不能将没有实际测试的数据写成已通过。

六、最终交付

提供完整源码、新增美术资源、视觉配置、
运行说明、自动化测试、前后视觉对比截图、
性能数据、风险说明和降级方案。

列出所有修改文件、未完成项、已知限制及验证结果。
```

---

# 最终实施建议

本次升级的优先级应当明确为：

**第一优先级是青铜机关的实体厚度，第二优先级是混成异兽的关节与空间感，第三优先级是真灵和 Boss 的精细手绘动画。**

其中最值得保留的技术优势，是你当前工程已经建立的五轴拼装体系、细分网格、水墨角色 Shader、事件编排、弹簧动作和独立 HUD。

在这些基础上增加立体空间表现，能够最大程度复用现有工程成果。

我建议将以下四个画面作为整个版本的最终视觉验收标杆：

1. **青铜造化轮**在玩家下拉拉杆时，铜质齿轮真实啮合，滚轴逐个落定，锁魂钉插入窗口，能够感受到上古机关的重量。
2. **五轴混成异兽**在停轴过程中逐步装配，头部前探、尾部甩动、金翎展开，雷云在身体后方滚动。
3. **夫诸真灵**从水墨中显现，鹿角向镜头展开，尾羽层层舒展，踏地掀起具有前后空间关系的水浪。
4. **饕餮 Boss**从远景压向玩家，獠牙张开，前爪扑击，吞噬造化轮中的部件，最终在水墨冲击中消散入卷。

当这四个画面同时满足原画质感、立体空间感、动作表现和操作清晰度时，就可以确认本次技术路线具备全量推广价值。
# 《山海造化轮》v1.2.0　试玩与验收

[离线单页](../../builds/山海造化轮.html) · [分阶段记录](../v1.2_progress.md) · [调色与十八幅重绘规格](../art-direction-v1.2.md) · [运行命令](../../README.md#复核命令)

![卷三北山经，五轴全部展开](五轴实战.jpg)

## 版本核验

macOS，Node.js 22.23.2，Google Chrome 159.0.8154.108。浏览器走本地 Vite 站点，离线复验直接打开 file 协议单页。单测、战斗矩阵和浏览器操作分开计数。

| 阶段 | npm test | npm run build |
| --- | --- | --- |
| Phase 1　战斗结算和操作 | 263 / 263 | 通过 |
| Phase 2　雕版矿彩与造化轮 | 264 / 264 | 通过 |
| Phase 3　配乐与声场 | 268 / 268 | 通过 |
| Phase 4　构筑、演出与战报 | 280 / 280 | 通过 |
| Phase 5　综合验收 | 281 / 281 | 通过 |

最终测试无跳过、失败或取消。构建包含 TypeScript 检查、Vite 静态站与离线单页，零报错、零警告。离线版内嵌 117 张图，约 17.1 MiB，音乐和音效无外部音频文件。

### 从新档试玩

- `tests/views.mjs` 以可见 Chrome 窗口、默认速度、全新浏览器上下文启动。依次走完[自定义机匣存名](机匣预设.jpg)、输入种子、[远端节点检视](南山舆图.jpg)、转动、回车出击、战绩页。覆盖下表四档及原有 806 × 852。手机档使用 Chrome 设备视口和触摸事件模拟。
- `tests/browser.mjs` 通过界面推演，逐步对比自动存档，加速播放演出。火脉种子 11 用 228 个操作抵达终局，18 胜，剩余气运 28。问道用 344 个操作完成全部 36 关，共 108 星。
- `tests/interaction.mjs` 和 `tests/slots.mjs` 覆盖五步教学、拖动、覆盖确认、旧档迁移、损坏文件、导入恢复、长按、晋升、守卷切换及五模式独立续局。
- `tests/combat-matrix.ts` 逐场校验预演、出击、气运与终态，涵盖 23 种敌人配置、5 台机匣、13 个难度，共 1,495 场、5,332 回合。

### 稀有情境与画面实测

`tests/v12-browser.mjs` 用隔离存档定位首领、稀有奖励和濒死等局面，在 Chrome 中以原速、动效和音乐开启的状态进行点击、键盘、悬停、触摸、下载。首领截图读取 CSS 动画时间，不暂停动画。`tests/hand.mjs` 与 `tests/offerings.mjs` 从引擎合法操作得到的存档出发，实点 [11 张手牌](十一张手牌.jpg)及 65 个铸炉和天梯选项。所有验收脚本检查页面异常及控制台，最终复测为 0 Error / 0 Warning。

| 视口 | 操作与测量 | 画面 |
| --- | --- | --- |
| 1440 × 900 | 31 张基础牌和 30 个淬炼版均检查牌名与说明的溢出。31 种不同的雕版图案。设置、牌库、印章与悬停连线可读。 | [守卷饕餮](标题与守卷饕餮.jpg) · [牌库](天命牌库.jpg) · [逐张裁取的牌面](木刻符牌.jpg) · [法宝连线](法宝连线.jpg) |
| 1280 × 800 | 第五轴「锁定 减反伤」距按钮右缘约 33.4 px，水平溢出 0 px。法则与舞台留距 13.2 px。补测 1024 与 1440 宽，右缘余量分别约 26.7 和 37.6 px。 | [首转前](五轴首转前.jpg) · [五轴实战](五轴实战.jpg) · [双印与角标](双印与角标.jpg) · [锁魂铜钉](锁魂铜钉.jpg) |
| 800 × 850 | 横向画布未翻转。设置切换鉴物，Esc 关闭面板后仍能点开部位详情。 | [设置](窄屏设置.jpg) · [鉴物](窄屏鉴物.jpg) · [试炼](窄屏试炼开局.jpg) |
| 390 × 844 | 横屏提示、鉴物按钮、点击部位、长按手牌 530 ms、关闭后继续转动均通过。 | [竖屏](手机竖屏.jpg) · [鉴物](手机鉴物.jpg) |

- [偷天换日](偷天换日.jpg)实测预演与落牌同为伤害 96、护盾 75、击后气运 29。另测[聚灵诀选盾与回溯](回溯前.jpg)、[致命确认](致命确认.jpg)、[前五关后直入第 36 关](十灵特训.jpg)。
- [每日生效值](每日残卷.jpg)在[游历法则](游历法则.jpg)顶部。六种[天梯附魔](天梯择路.jpg)均实点进入第五层，核对法宝说明。
- [双附魔](双附魔神槽.jpg)与[拓印](拓印秘牌.jpg)使用同一独立种子抽签，每种配置 9%，每局至多兑现其中一次。种子 1 至 10,000 中分别有 867 和 862 局被分配机会。玩家仍需抵达对应地点且有合适的槽或淬炼牌。
- [定场诗](首卷定场.jpg)可跳过。[刑天断首](刑天断首.jpg)后首转前缝首。[烛阴白昼](烛阴白昼.jpg)和[永夜](烛阴永夜.jpg)按两次转轮实拍。[开镜](混沌开镜.jpg)、[碎裂](铜镜碎裂.jpg)和[暗影轮](暗影造化轮.jpg)来自同一次攻击。
- [逐拍共鸣](逐拍共鸣.jpg)后[干戚落地](干戚落地.jpg)，进入[战绩与开匣](三战告捷.jpg)。[饕餮战报](战报示例.png)和[自创真灵云渚](自创真灵.png)均由 Chrome 下载，尺寸 1080 × 1620。同一测试档在 Vite 与离线版导出的两组 PNG 分别逐字节相同。示例所列历史最高、构筑及种子取自测试存档。

### 声场与美术

- `tests/audio.mjs` 实际调用游戏音源，在 Chrome OfflineAudioContext 中以 48 kHz 双声道渲染五首乐曲的 40 个小节、十灵声音和左右落槽。每小节均有信号，17 份渲染的最大绝对峰值约 0.414，左右停轴主声道均方根约为对侧的 3 倍。此项验证关注信号、空间方位与削顶，未做耳机盲听。
- 首次处理前已逐文件校对本地 `art-backup/` 中的 128 个原始 WebP，备份目录被 Git 忽略。`sharp` 从原件处理 72 个部位、20 个敌人、4 个整身真灵、标题白虎及 4 幅山水，生成一幅 512 × 512 的纸纹。[原件与套印对照](原件与套印.jpg)左列为原图，右列为处理结果。羊颈以 SVG 鬃毛遮蔽铜口，标题兽足下叠雾，山水留出中部云气。另见[九幅抽样](套印抽检.png)与[狻猊躯在铸炉中的卡底](狻猊躯.jpg)。其余六灵使用部位和 SVG 拼装。本次未使用生图，委托书中的十八张属于后续人工替换规格。

## 修改文件清单

重复跨阶段的文件按职责合列。目录名后的文件均为该目录直接子项。

| 阶段 | 新增 | 修改 |
| --- | --- | --- |
| Phase 1 | `tests/revision.test.ts` | `src/engine/` 下的 `battleTypes.ts`、`pressure.ts`、`clash.ts`、`combatReducer.ts`、`controls.ts`、`daily.ts`、`tower.ts`。`src/main.tsx` 和 `src/ui/` 下的 `Battle.tsx`、`Art.tsx`、`Forecast.tsx`、`Journey.tsx`、`Panels.tsx`、`Roots.tsx`、`Saves.tsx`、`motion.ts`、`battle.css`、`relic.css`、`details.css`。`tests/` 下的 `bloodlines.test.ts`、`expedition.ts` |
| Phase 2 | `scripts/stylize-art.mjs`、`public/art/fibres.webp`、`src/ui/InkIcons.tsx`、`docs/art-direction-v1.2.md` | `.gitignore`、`index.html`、`package.json`、`package-lock.json`、`scripts/portable.mjs`、`public/art/` 上述 101 幅原路径图。`src/ui/` 下的 `arcanaArt.ts`、`anatomy.tsx`、`beastInlay.ts`、`beastRegalia.tsx`、`Drum.tsx`、`Home.tsx`、`Compass.tsx`、`Codex.tsx`、`Lineage.tsx` 及上列界面。样式 `arcana.css`、`base.css`、`battle.css`、`beast.css`、`beats.css`、`codex.css`、`details.css`、`heaven.css`、`home.css`、`journey.css`、`lineage.css`、`molt.css`、`panels.css`、`relic.css`、`resonance.css`、`reunion.css`、`roots.css`、`scroll.css`、`teaching.css`。`tests/content.test.ts` |
| Phase 3 | `src/ui/audioScore.ts`、`tests/audio.test.ts`、`tests/audio.mjs` | `src/main.tsx`、`src/ui/audio.ts`、`src/ui/motion.ts` |
| Phase 4 | `src/engine/report.ts`、`src/ui/Drama.tsx`、`src/ui/drama.css`、`src/ui/exportReport.ts`、`tests/ascension.test.ts` | `src/types/game.ts`、`src/data/` 下的 `equipment.ts`、`bossRules.ts`、`challenges.ts`。`src/engine/` 下的 `battleTypes.ts`、`combatReducer.ts`、`controls.ts`、`evaluator.ts`、`journey.ts`、`progression.ts`、`resolution.ts`、`scroll.ts`、`setup.ts`、`steps.ts`、`tower.ts`。`src/main.tsx`、`src/ui/Scroll.tsx` 及上列战斗、旅途、机匣、面板与动效文件。`tests/` 下的 `challengePaths.ts`、`expedition.ts` |
| Phase 5 | `tests/v12-browser.mjs`、`docs/v1.2_progress.md`、本目录复验报告、截图与 PNG | `README.md`、`tests/views.mjs`、`tests/almanac.test.ts`、`tests/chronicle.test.ts`、上述实测修正涉及的界面、引擎与测试文件，以及 `builds/山海造化轮.html` |

浏览器实测修正明细见[进度记录](../v1.2_progress.md)。[公网试玩](https://chenxil09.github.io/shanhaijingtulu/)沿用原网址和二维码。

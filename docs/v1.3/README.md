# 《山海造化轮》v1.3.0 实机复验

[直接试玩](https://chenxil09.github.io/shanhaijingtulu/)　·　[离线单页](../../builds/山海造化轮.html)　·　[进度日志](../optimization_progress.md)　·　[玩法与操作](../../README.md)

![北山经 · 五轴实战](北山经.jpg)

## 发行体积

基线取仓库 v1.2.0 标签和对应的 Pages 部署 1ae5c69。首屏用全新桌面 Chrome 上下文，在 1440 × 900 下等候字体加载完成 1.75 秒，合计导航与资源的 decodedBodySize。此项包含预载，计 HTTP 解压后的资源字节。

| 范围 | v1.2.0 字节 | v1.3.0 字节 | 降幅 |
| --- | ---: | ---: | ---: |
| 离线 HTML | 17,938,618 | 7,258,533 | 59.5% |
| 标题首屏 | 3,124,163 | 1,630,065 | 47.8% |
| 美术目录全部 WebP | 12,352,006 | 6,089,592 | 50.7% |
| 守卷底图 beast.webp | 307,676 | 109,326 | 64.5% |
| 南山底图 land.webp | 202,776 | 26,744 | 86.8% |
| 狌狌立绘 | 225,610 | 65,684 | 70.9% |

## Step 1　异兽、符牌与天气

先复制 129 张 v1.2.0 原图到本机已忽略的 `art-backup/v1.2.0/` 并逐件比对，旧备份仍在。脚本每次从该目录读取。新克隆如需重做，在仓库根目录执行以下命令，保留本机已有备份。

```sh
if [ ! -d art-backup/v1.2.0 ]; then
  mkdir -p art-backup/v1.2.0
  git archive v1.2.0 public/art | tar -x -C art-backup/v1.2.0 --strip-components=2
fi
node scripts/optimize-assets.mjs
npm run build
```

使用 sharp 等比缩小，缩放上限与 WebP 质量分别为山水 1600/78、守卷 900/80、敌人 632/80、部位 350/80、真灵 740/80。透明通道质量 80，禁止放大。旧牌图和法宝图继续留档，离线包中 111 张位图均在 Chrome 解码。字体取正文子集，用户自取名可回退系统宋体。所有动效、风纹、乐曲、篆印和长卷都由代码绘制或合成。本轮无生图。

- [35 张手牌实拍](木刻符牌.jpg)　·　[25 枚法宝印与牌面](法宝与手牌.jpg)　·　[濒危与听牌](听牌.jpg)
- [南山竹叶](南山经.jpg)　·　[西山沙尘](西山经.jpg)　·　[北山雪雾](北山经.jpg)　·　[大荒星环](大荒.jpg)

## Step 2　跨回合与机匣构筑

新增 4 张手牌及淬炼版、3 件部位、7 件法宝与 4 项鬼市交易。过载以第三次重转为界，即首转后的第四拉。启匣惊雷按规格中的数值取普通 ×1.5、淬炼 ×2。三才镇枢的连续数值各分一半，按整次触发的效果按奇数回合传首、偶数回合传尾。血祭的入战扣运保底 1。熔宝仅计普通品质。

[蛰伏与吞污](蛰伏.jpg)　·　[五德天劫](五德.jpg)　·　[过载滑齿](过载.jpg)　·　[鬼市熔宝](鬼市.jpg)

## Step 3　放归与演武

放归名额 12 尊，可单独启用和封存。火、水、金、木的两战决胜记录影响后续地脉和奇遇。高天劫和部分精英、首领会泼墨、连轴或借运。签中保存种子、机匣、兽名、首躯尾、附魔、天赋与最高一击，以 CRC16 检查抄录错误。分享码可以自行生成，不能证明战绩真伪。同种赴约沿用种子和机匣，个人整备、局外记录和决策仍会影响内容。演武独立结算，存档只写入演武战绩。

[旧灵重逢](重逢.jpg)　·　[宿业入侵](入侵.jpg)　·　[泼墨与连轴](机匣劫.jpg)　·　[粘贴基因签](基因签.jpg)　·　[以兽会友](演武.jpg)

## Step 4　听觉、新档与战报

八种声纹支持帝江盲转辨形。五套八小节配乐覆盖四卷与决战。停轴声像从左到右，听牌时在 180 毫秒内把音乐低通压至 320 Hz。古琴采用 Karplus–Strong 拨弦与 1.4 秒程序混响。未添加外部音频。

新档先显示两种玩法。完成一局或击败首卷首领后自动解封。老手开关可直接选问道关卡和天劫等级，保留原有星数、收藏与通关记录。名录记住同形最高一击的装备。缺少原始种子的旧名录使用种子 0，缺少机匣则使用青铜古轮，未记载的法宝和天劫不引用另一局。

[初入山海](启卷.jpg)　·　[老手模式](老手模式.jpg)　·　[古卷解封](解封.jpg)　·　[盲转](盲转.jpg)　·　[名录](名录.jpg)　·　[战报预览](战报.jpg)

## 验收范围

| 环境 | 结果 |
| --- | --- |
| npm test 与 npm run build | 306/306，TypeScript 与正式构建通过，无警告 |
| Chrome 1440 × 900 与 1280 × 800 | 各自使用种子 11 完成一局，237 步、18 胜、剩余气运 61。每步对照引擎状态，四卷实测天气帧变化。[笔记本五轴](五轴.jpg) |
| 问道和交互 | 36 关 108 星，344 步。覆盖旧档迁移、JSON 进出、拖柄、触屏长按及五模式续局 |
| [800 × 850 分屏](分屏.jpg) | 桌面保持横向舞台，设置与鉴物正常 |
| [390 × 844 手机](手机.jpg) | 触屏竖持时沿用横向舞台及可关闭提示，[鉴物](鉴物.jpg)与拖动正常 |
| 战报与音频 | 结算与名录实下载 1080 × 1620 PNG，复制回读并导入演武。Chrome 48 kHz 双声道渲染 26 组样本，检查各段能量、峰值和声像 |

使用桌面 Chrome 159 和浏览器触屏仿真。长流程加速演出，通过真实界面操作。放归、生态、过载等稀有情形用隔离存档定位，再经界面触发。战报预览为 PNG 下载件的 JPEG 副本。检查中修复了五德印章遮挡、同地脉键冲突、同名旧灵装备串档、混合品质熔宝范围、战报翼尖留白以及旧脚本的 31 张牌固定上限。浏览器验收未记录控制台错误或警告。性能与声场测试仅覆盖上述环境。


## 分步改动文件清单

目录中列出相对文件名。包括同一文件在不同阶段的修改，以及旧的 exportReport.ts 迁往 ShareScroll.ts。

### Step 1

- 根目录　`index.html`、`package-lock.json`、`package.json`、`vite.config.ts`
- `builds/`　`山海造化轮.html`
- `docs/`　`optimization_progress.md`
- `public/art/`　`beast.webp`、`fibres.webp`、`iron.webp`、`jade.webp`、`lacquer.webp`、`land.webp`、`land2.webp`、`land3.webp`、`land4.webp`、`paper.webp`、`wheel.webp`
- `public/art/foes/`　`baihu.webp`、`chaos.webp`、`dijiang.webp`、`fei.webp`、`fox.webp`、`gonggong.webp`、`gudiao.webp`、`lushu.webp`、`luwu.webp`、`qiongqi.webp`、`qitu.webp`、`taotie.webp`、`xiangliu.webp`、`xingtian.webp`、`xingxing.webp`、`xuanwu.webp`、`zheng.webp`、`zhujian.webp`、`zhuyan.webp`、`zhuyin.webp`
- `public/art/parts/`　`abyssFin.webp`、`axe.webp`、`basilisk.webp`、`beast.webp`、`bifang.webp`、`bladeClaw.webp`、`blaze.webp`、`bloodSpur.webp`、`bone.webp`、`brush.webp`、`cinder.webp`、`claw.webp`、`cloudFleece.webp`、`dawnBrush.webp`、`deer.webp`、`dijiangWing.webp`、`dragon.webp`、`dragonHead.webp`、`drought.webp`、`face.webp`、`fangViper.webp`、`feather.webp`、`fish.webp`、`fox.webp`、`fuzhuHead.webp`、`genesis.webp`、`ghost.webp`、`ghostBrush.webp`、`horse.webp`、`iceWing.webp`、`iron.webp`、`ivory.webp`、`jadeClaw.webp`、`jadeShell.webp`、`jadeSteed.webp`、`koi.webp`、`luwuHead.webp`、`marsh.webp`、`meteor.webp`、`moonFox.webp`、`night.webp`、`nightMask.webp`、`obsidian.webp`、`phoenix.webp`、`plume.webp`、`qingqiu.webp`、`qiongqiHead.webp`、`redSteed.webp`、`reefShell.webp`、`riverShell.webp`、`rock.webp`、`rot.webp`、`sageMask.webp`、`serpent.webp`、`sheep.webp`、`silverPelt.webp`、`snake.webp`、`solstice.webp`、`sunViper.webp`、`swift.webp`、`thornFleece.webp`、`thunder.webp`、`thunderTail.webp`、`tiger.webp`、`torrent.webp`、`turtle.webp`、`windClaw.webp`、`wings.webp`、`witch.webp`、`wolfPelt.webp`、`xiangliuHead.webp`、`zouwu.webp`
- `public/art/spirits/`　`fox.webp`、`fuzhu.webp`、`taotie.webp`、`yinglong.webp`
- `public/art/wheels/`　`abyss.webp`、`fox.webp`、`kunlun.webp`、`sky.webp`
- `scripts/`　`optimize-assets.mjs`、`portable.mjs`
- `src/`　`main.tsx`
- `src/ui/`　`Art.tsx`、`Atmosphere.tsx`、`Battle.tsx`、`anatomy.tsx`、`artSource.ts`、`beast.css`、`beastRegalia.tsx`、`treasureIcon.ts`
- `tests/`　`edition.mjs`、`edition.test.ts`、`scroll.test.ts`

### Step 2

- `docs/`　`optimization_progress.md`
- `src/data/`　`arcana.ts`、`ascended.ts`、`challenges.ts`、`equipment.ts`、`journey.ts`、`lateParts.ts`、`tower.ts`
- `src/engine/`　`battleTypes.ts`、`clash.ts`、`combatReducer.ts`、`controls.ts`、`daily.ts`、`evaluator.ts`、`journey.ts`、`legacy.ts`、`mechanics.ts`、`progression.ts`、`resolution.ts`、`setup.ts`、`steps.ts`、`trades.ts`
- `src/types/`　`game.ts`
- `src/ui/`　`Battle.tsx`、`Forecast.tsx`、`Journey.tsx`、`arcanaArt.ts`、`arcanaPreview.ts`、`audio.ts`、`journey.css`、`motion.ts`、`relic.css`、`treasureIcon.ts`
- `tests/`　`arcana.test.ts`、`content.test.ts`、`journey.test.ts`、`mechanics_v2.test.ts`、`plans.test.ts`、`revision.test.ts`、`scroll.test.ts`、`tempering.test.ts`、`tower.test.ts`、`v13-browser.mjs`

### Step 3

- `docs/`　`optimization_progress.md`
- `src/`　`main.tsx`
- `src/data/`　`equipment.ts`
- `src/engine/`　`battleTypes.ts`、`clash.ts`、`combatReducer.ts`、`controls.ts`、`duels.ts`、`ecology.ts`、`hazards.ts`、`journey.ts`、`legacy.ts`、`pressure.ts`、`progression.ts`、`report.ts`、`resolution.ts`、`scroll.ts`、`setup.ts`、`shareCode.ts`、`steps.ts`
- `src/ui/`　`Battle.tsx`、`GeneBook.tsx`、`Home.tsx`、`Journey.tsx`、`Panels.tsx`、`Saves.tsx`、`ecology.css`、`treasureIcon.ts`
- `tests/`　`content.test.ts`、`meta_ecology.test.ts`、`v13-browser.mjs`

### Step 4

- 根目录　`README.md`、`vite.config.ts`
- `builds/`　`山海造化轮.html`
- `docs/`　`optimization_progress.md`
- `docs/v1.3/`　`README.md`、`五德.jpg`、`五轴.jpg`、`入侵.jpg`、`分屏.jpg`、`北山经.jpg`、`南山经.jpg`、`名录.jpg`、`听牌.jpg`、`启卷.jpg`、`基因签.jpg`、`大荒.jpg`、`战报.jpg`、`手机.jpg`、`木刻符牌.jpg`、`机匣劫.jpg`、`法宝与手牌.jpg`、`演武.jpg`、`盲转.jpg`、`老手模式.jpg`、`蛰伏.jpg`、`西山经.jpg`、`解封.jpg`、`过载.jpg`、`重逢.jpg`、`鉴物.jpg`、`鬼市.jpg`
- `src/`　`main.tsx`
- `src/data/`　`journey.ts`
- `src/engine/`　`battleTypes.ts`、`legacy.ts`、`progression.ts`、`report.ts`、`scroll.ts`、`shareCode.ts`、`shareReport.ts`、`trades.ts`
- `src/ui/`　`Battle.tsx`、`Codex.tsx`、`Home.tsx`、`Journey.tsx`、`Panels.tsx`、`ReportButtons.tsx`、`Saves.tsx`、`Scroll.tsx`、`ShareScroll.ts`、`audio.ts`、`audioScore.ts`、`exportReport.ts`、`home.css`、`motion.ts`、`panels.css`、`relic.css`、`scroll.css`、`voicePrint.ts`
- `tests/`　`audio.mjs`、`audio.test.ts`、`browser.mjs`、`interaction.mjs`、`mechanics_v2.test.ts`、`meta_ecology.test.ts`、`slots.mjs`、`v12-browser.mjs`、`v13-browser.mjs`、`views.mjs`

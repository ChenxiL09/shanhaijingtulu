import type { EnemyDefinition, EnemyIntent } from '../types/game'
import { byId } from './registry'

const intent = (name: string, damage: number, shield = 0): EnemyIntent => ({ name, damage, shield })

function enemy(
  id: string,
  name: string,
  title: string,
  rank: EnemyDefinition['rank'],
  hp: number,
  description: string,
  intents: EnemyIntent[],
  assetKey = id,
): EnemyDefinition {
  return { id, name, title, rank, hp, description, intents, assetKey }
}

export const enemies = byId<EnemyDefinition>([
  enemy('xingxing', '狌狌', '招摇山客', 'normal', 110, '水克火。用两处水打断偷袭，受伤则下回合少转一次。', [
    intent('偷袭', 18),
  ]),
  enemy('lushu', '鹿蜀', '杻阳赤尾', 'normal', 130, '长鸣后使出冲锋，双火能打断。', [
    intent('踏击', 27),
    intent('长鸣', 14, 22),
    intent('冲锋', 49),
  ]),
  enemy(
    'yulu',
    '雨鹿',
    '泽畔鸣泉',
    'normal',
    160,
    '雨幕吸收第一击的一半。至少留一转或凑成相生可穿透。',
    [intent('鸣泉', 27), intent('骤雨', 40, 15)],
    'lushu',
  ),
  enemy(
    'cangfeng',
    '苍锋',
    '铁羽疾风',
    'normal',
    260,
    '收翼须留一转或成真灵，展翼须至少重转一次。',
    [intent('收翼', 38), intent('展翼', 53)],
    'gudiao',
  ),
  enemy('gudiao', '蛊雕', '泽中啼婴', 'normal', 160, '偶数回合塞入腐骨，转到损失 5 气运。双土可阻。', [
    intent('啄击', 27),
    intent('腐骨', 43),
  ]),
  enemy(
    'gudiaoElite',
    '蛊雕',
    '雷泽凶禽',
    'elite',
    280,
    '偶数回合塞入腐骨，转到损失 5 气运。双土可阻。',
    [intent('啄击', 33), intent('腐骨', 54, 25)],
    'gudiao',
  ),
  enemy('fox', '青丘妖狐', '魅惑扰轴', 'elite', 320, '提前标出魅惑目标。锁定该轴，可阻止她拨轮。', [
    intent('魅惑', 31),
    intent('狐火', 52),
  ]),
  enemy(
    'xingtian',
    '刑天',
    '无首舞干戚',
    'boss',
    680,
    '开局断首两回合，断首时躯轴基础攻防翻倍。半血时获得 80 盾并蓄力重击。',
    [intent('重劈', 32), intent('干戚防御', 20, 25), intent('断首', 45), intent('致命重击', 50)],
  ),
  enemy(
    'qiongqi',
    '穷奇',
    '惩善扬恶',
    'boss',
    650,
    '遇纯血或祥瑞真灵，先获伤害 40% 的护盾。遇杂交凡种或诡异部位，承伤 ×1.8。',
    [intent('扬恶', 34), intent('惩善', 60)],
  ),

  enemy('baihu', '白虎', '西陲之守', 'normal', 260, '先伏身蓄盾，继而猛扑。', [
    intent('潜伏', 23, 48),
    intent('猛扑', 68),
  ]),
  enemy('zheng', '狰', '章莪独角', 'normal', 260, '以五尾横扫，再以独角冲撞。', [
    intent('横扫', 36),
    intent('冲撞', 58, 16),
  ]),
  enemy('dijiang', '帝江', '无面之舞', 'elite', 650, '隔回合隐去部位图文，可听停轴之音、辨五行微光。', [
    intent('振翅', 58),
    intent('迷舞', 22, 40),
  ]),
  enemy(
    'taotie',
    '饕餮',
    '贪食无厌',
    'boss',
    1450,
    '连续两回合锁定同一槽位会被吞噬，累计造成 250 伤害后可夺回。',
    [intent('吞食', 38), intent('裂地', 72)],
  ),
  enemy(
    'luwu',
    '陆吾',
    '九部天律',
    'boss',
    1400,
    '奉律眩晕且承伤翻倍。游历中每回合第 3 张牌起先叠 18 盾，可反夺。',
    [intent('天罚', 65)],
  ),

  enemy('xuanwu', '玄武', '北冥玄甲', 'normal', 600, '龟甲与蛇击交替而至。', [
    intent('玄甲', 27, 100),
    intent('蛇击', 78),
  ]),
  enemy('zhuyan', '朱厌', '小次兵燹', 'normal', 600, '捶地后举石重击。', [
    intent('撼地', 44),
    intent('飞石', 79),
  ]),
  enemy(
    'zhujian',
    '诸犍',
    '衔尾独目',
    'normal',
    548,
    '奇数回合咆哮震钉。出击锁两轴及以上，下回合少 1 锁魂钉，双克可阻。',
    [intent('裂吼', 63), intent('衔尾', 30, 44)],
  ),
  enemy(
    'fei',
    '蜚',
    '太山行疫',
    'normal',
    565,
    '赤瘴宜水克，疫土宜木克。未克制则污染躯轴，落到腐骨失 5 气运，战后净化。',
    [intent('赤瘴', 34, 21), intent('疫土', 56)],
  ),
  enemy('qitu', '鵸鵌', '三首六尾', 'normal', 530, '三首齐鸣，常追两次，唳天追三次。锁翼少一击，双克全断。', [
    intent('三喙', 32),
    intent('振羽', 23, 33),
    intent('唳天', 40),
  ]),
  enemy('xiangliu', '相柳', '九首洪灾', 'elite', 1700, '九首轮番吐息，间以洪水护身。', [
    intent('吐息', 45),
    intent('洪流', 83, 85),
  ]),
  enemy('gonggong', '共工', '不周山倾', 'boss', 3800, '第二回合起逆序结算，由天象至首部。', [
    intent('洪波', 38),
    intent('触山', 90),
    intent('崩石', 46, 110),
  ]),
  enemy(
    'zhuyin',
    '烛阴',
    '明晦之主',
    'boss',
    3900,
    '每次转动交换昼夜。昼伤害 ×1.5、无盾，夜伤害减半、护盾翻倍。',
    [intent('吐焰', 32), intent('寒息', 72)],
  ),
  enemy(
    'chaos',
    '混沌',
    '浑沦未判',
    'boss',
    9999,
    '闭窍时古方倍率减半、终结技照常，自创真灵破沌 ×1.3。开镜后奇回留1气、偶回转数归零，否则普通伤害仅余两成。自创不受节律限制。同形反10，连锁同轴另反18。旧方普通伤害仅余两成，反12且锁同形无法打断，双克可破。',
    [intent('浑沦', 82), intent('未判', 37, 95)],
  ),
])

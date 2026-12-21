import { ascendedParts, carved } from './ascended'
import { effect, part } from './partDefinition'

// Keep the initial wing and aura entries first to maintain a stable order in the seeded reward pools.
export const lateParts = [
  // 过卷后可用的初始羽翼与天象
  part('axe', '刑天干戚', 'wing', 'metal', 'deity', 8, 6, 0, '背负干戚', {
    act: 2,
    tier: 'rare',
    description: '首部额外结算 1 次。',
    effects: [{ ...effect('retrigger_axis', 1), targetAxis: 'head' }],
  }),
  part('plume', '金翎', 'wing', 'metal', 'bird', 12, 10, 0.3, '翼有金翎', { act: 2 }),
  part('swift', '乘风翼', 'wing', 'wood', 'bird', 5, 6, 0.3, '负风而行', {
    act: 2,
    description: '首次重转免费。',
    effects: [effect('free_respin', 1, 'on_spin_land')],
  }),
  part('wings', '破云翼', 'wing', 'water', 'bird', 10, 5, 0.2, '振翅破云', {
    act: 2,
    description: '出击无视敌方护盾。',
    effects: [effect('pierce', 1)],
  }),
  part('drought', '大旱', 'aura', 'fire', 'deity', 10, 0, 0, '所至千里旱', {
    act: 3,
    xMult: 1.6,
    description: '伤害 ×1.6。',
  }),
  part('night', '永夜', 'aura', 'water', 'deity', 0, 18, 0, '日月为之隐', {
    act: 3,
    xMult: 1.4,
    description: '伤害 ×1.4。',
  }),
  part('thunder', '惊蛰', 'aura', 'wood', 'deity', 12, 6, 0, '一鸣惊百虫', {
    act: 3,
    xMult: 1.7,
    description: '伤害 ×1.7。',
  }),
  part('meteor', '星陨', 'aura', 'earth', 'deity', 6, 8, 0, '群星为之陨', {
    act: 3,
    tier: 'rare',
    xMult: 2,
    description: '伤害 ×2。',
  }),

  // 西山经。额外的锁魂钉与尾部重演，让不同部位有机会成为构筑核心。
  part('luwuHead', '陆吾首', 'head', 'metal', 'deity', 17, 6, 0.1, '面负虎文，目察九州', {
    act: 2,
    tier: 'rare',
    description: '下回合多得 1 枚锁魂钉。',
    effects: [effect('extra_lock', 1)],
  }),
  part('obsidian', '墨兽躯', 'body', 'earth', 'eldritch', 22, 12, 0.2, '身黑如漆，行而无影', {
    act: 2,
    tier: 'rare',
  }),
  part('jadeShell', '碧玉甲', 'body', 'water', 'scale', 4, 18, 0, '背有玉甲，光映如镜', {
    act: 2,
    description: '结算至此时，每点基础护盾使倍率 +0.025。',
    effects: [effect('convert_shield_to_mult', 0.025)],
  }),
  part('cinder', '赤鸾尾', 'tail', 'fire', 'bird', 6, 0, 0.8, '尾羽似霞，落地生芝', {
    act: 2,
    tier: 'rare',
    description: '出击后回复 4 点气运。',
    effects: [effect('heal_hp', 4)],
  }),
  part('windClaw', '狰爪', 'tail', 'wood', 'beast', 12, 4, 0.5, '其爪裂木有声如石', {
    act: 2,
  }),
  part('dijiangWing', '帝江翼', 'wing', 'earth', 'deity', 5, 5, 0, '翼如黄囊，舞而善歌', {
    act: 2,
    tier: 'rare',
    description: '尾部额外结算 1 次。',
    effects: [{ ...effect('retrigger_axis', 1), targetAxis: 'tail' }],
  }),

  // 北山经。叠加诡异、穿盾、重演躯轴，在出击顺序变动时各有取舍。
  part('xiangliuHead', '相柳首', 'head', 'water', 'eldritch', 18, 7, 0.2, '九口并张，吐水为泽', {
    act: 3,
    tier: 'rare',
    description: '每个诡异部位使倍率 +0.45。',
    effects: [effect('eldritch_mult', 0.45)],
  }),
  part('moonFox', '寒狐首', 'head', 'wood', 'beast', 17, 8, 0, '耳生霜花，目若弦月', {
    act: 3,
    description: '下回合多抽 1 张牌。',
    effects: [effect('draw_card', 1)],
  }),
  part('blaze', '熔岩躯', 'body', 'fire', 'scale', 23, 8, 0.2, '鳞间流火，足下销金', {
    act: 3,
    description: '出击时自损 4 点气运，下回合灵气 +1。',
    effects: [effect('self_damage', 4), effect('gain_energy_next_turn', 1)],
  }),
  part('torrent', '洪涛尾', 'tail', 'water', 'scale', 9, 14, 0.6, '尾能逆流，触石而穿', {
    act: 3,
    tier: 'rare',
    description: '出击无视敌方护盾。',
    effects: [effect('pierce', 1)],
  }),
  part('iceWing', '朔风翼', 'wing', 'water', 'bird', 8, 0, 0, '振翅而朔风至', {
    act: 3,
    tier: 'rare',
    description: '躯部额外结算 1 次。',
    effects: [{ ...effect('retrigger_axis', 1), targetAxis: 'body' }],
  }),
  part('solstice', '冬至', 'aura', 'metal', 'deity', 0, 12, 0, '所行日短而夜长', {
    act: 3,
    tier: 'rare',
    xMult: 1.5,
    description: '伤害 ×1.5，下回合多抽 1 张牌。',
    effects: [effect('draw_card', 1)],
  }),

  // 大荒海内经。集齐三印后可选，便于在混沌压制古方时保留自创真灵的部件。
  part('genesis', '辟地', 'aura', 'earth', 'deity', 8, 8, 0, '一踏而山海分', {
    act: 4,
    tier: 'rare',
    xMult: 1.8,
    description: '伤害 ×1.8，下回合多得 1 枚锁魂钉。',
    effects: [effect('extra_lock', 1)],
  }),
  ...ascendedParts,
  carved(
    'carrion',
    '食腐饕口',
    '饕',
    'ghost',
    'crown',
    18,
    'earth',
    'eldritch',
    12,
    0,
    0,
    '啖石如饴',
    '吞下相邻正面废槽，永久攻 +6，本击倍率 +1.2。',
    [],
  ),
  carved(
    'smelter',
    '炼石熔躯',
    '熔',
    'beast',
    'mantle',
    -28,
    'fire',
    'eldritch',
    10,
    14,
    0,
    '腹藏赤炉',
    '全轮每有一个废槽，自身基础攻盾各 +5。',
    [],
  ),
  carved(
    'scorpion',
    '甩秽蝎尾',
    '螫',
    'bone',
    'forepaw',
    49,
    'wood',
    'eldritch',
    8,
    0,
    0.4,
    '尾有秽刺',
    '每个正面废槽使敌方本回合主攻 −10。',
    [],
  ),
]

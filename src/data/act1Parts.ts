import type { EvolutionBranch, PartDefinition, ReelAxisType } from '../types/game'
import { effect, part } from './partDefinition'
import { lateParts } from './lateParts'
import { branches, transforms } from './transformations'
import { byId } from './registry'

export const initialSlots: Record<ReelAxisType, string[]> = {
  head: ['tiger', 'tiger', 'fox', 'snake', 'deer', 'face'],
  body: ['sheep', 'sheep', 'serpent', 'turtle', 'horse', 'beast'],
  tail: ['claw', 'claw', 'fish', 'brush', 'feather', 'bone'],
  wing: ['axe', 'plume', 'swift', 'wings'],
  aura: ['drought', 'night', 'thunder', 'meteor'],
}

function branch(
  targetPartId: string,
  branchName: string,
  conditionType: EvolutionBranch['conditionType'],
  requiredCount: number,
  conditionParam?: string[] | number,
): EvolutionBranch {
  return { targetPartId, branchName, conditionType, requiredCount, conditionParam }
}

const definitions: PartDefinition[] = [
  part('tiger', '虎首', 'head', 'metal', 'beast', 14, 0, 0, '额有王文', {
    evolutions: [
      branch('zouwu', '纯血走兽出击', 'pure_beast', 4),
      branch('qiongqiHead', '击败敌人', 'kill', 4),
    ],
  }),
  part('fox', '白狐首', 'head', 'wood', 'beast', 8, 0, 0, '首如白狐', {
    description: '抽 1 张牌。',
    effects: [effect('draw_card', 1)],
    evolutions: [
      branch('qingqiu', '纯血或相生出击', 'combo_pure_or_cycle', 3),
      branch('witch', '伤害超过 150', 'single_hit_over', 2, 150),
    ],
  }),
  part('snake', '赤蛇首', 'head', 'fire', 'scale', 10, 0, 0.3, '赤目而吐信'),
  part('deer', '鹿首', 'head', 'water', 'beast', 6, 8, 0, '冠有双角', {
    evolutions: [
      branch('fuzhuHead', '护盾达到 60', 'single_shield_over', 3, 60),
      branch('marsh', '与水系同台', 'synergy_with_elements', 4, ['water']),
    ],
  }),
  part('face', '人面', 'head', 'earth', 'deity', 10, 0, 0, '面若人而不言', {
    description: '下回合灵气 +1。',
    effects: [effect('gain_energy_next_turn', 1)],
  }),

  part('sheep', '羊身', 'body', 'earth', 'beast', 0, 14, 0, '身被羊毛'),
  part('serpent', '赤蛇躯', 'body', 'fire', 'scale', 10, 8, 0, '腹披赤鳞', {
    evolutions: [
      branch('dragon', '与水或火系同台', 'synergy_with_elements', 4, ['water', 'fire']),
      branch('basilisk', '弃置或消耗手牌', 'discard_or_exhaust_count', 5),
    ],
  }),
  part('turtle', '旋龟甲', 'body', 'water', 'scale', 0, 18, 0, '其背负旋甲'),
  part('horse', '白马躯', 'body', 'wood', 'beast', 8, 10, 0, '白身若马'),
  part('beast', '凡兽躯', 'body', 'metal', 'beast', 10, 8, 0, '背文如豹'),

  part('claw', '虎尾', 'tail', 'metal', 'beast', 10, 0, 0.4, '其尾有环，横扫如鞭'),
  part('fish', '鱼尾', 'tail', 'water', 'scale', 0, 10, 0.3, '尾如游鱼'),
  part('brush', '狐尾', 'tail', 'wood', 'beast', 0, 0, 0.5, '尾若狐而曳地', {
    description: '抽 1 张牌。',
    effects: [effect('draw_card', 1)],
  }),
  part('feather', '凡鸟尾', 'tail', 'fire', 'bird', 0, 0, 0.6, '尾生五色羽', {
    evolutions: [
      branch('phoenix', '与火系同台', 'synergy_with_elements', 3, ['fire']),
      branch('bifang', '与诡异同台', 'synergy_with_genus', 3, ['eldritch']),
    ],
  }),
  part('bone', '枯骨尾', 'tail', 'earth', 'eldritch', 16, 0, 0, '尾皆枯骨', {
    tier: 'cursed',
    description: '出击时自损 3 点气运。',
    effects: [effect('self_damage', 3)],
  }),

  // 分支蜕变
  part('qingqiu', '青丘灵首', 'head', 'wood', 'beast', 16, 0, 0, '两耳如青丘之月', {
    parentId: 'fox',
    description: '抽 2 张牌，随机一张牌费用减 1。',
    effects: [effect('draw_card', 2), effect('discount_card', 1)],
  }),
  part('witch', '惑世妖首', 'head', 'wood', 'beast', 22, 0, 0, '双瞳能摄人心', {
    parentId: 'fox',
    description: '敌人下回合攻击减半，附加 20 层诅咒。',
    effects: [effect('weaken_enemy_and_curse', 20)],
  }),
  part('dragon', '腾云蛟躯', 'body', 'water', 'scale', 18, 16, 0, '蛟身乘云', {
    parentId: 'serpent',
    description: '结算至此时，每点基础护盾使倍率 +0.05。',
    effects: [effect('convert_shield_to_mult', 0.05)],
  }),
  part('basilisk', '吞象巴蛇躯', 'body', 'fire', 'scale', 24, 10, 0, '腰粗足以吞象', {
    parentId: 'serpent',
    description: '每弃置或消耗一张牌，此槽基础攻击永久 +4。',
    effects: [effect('add_perm_attack_on_discard', 4, 'passive_in_reel')],
  }),
  part('phoenix', '凤凰真羽', 'tail', 'fire', 'bird', 0, 0, 1.4, '凤尾衔丹火', {
    parentId: 'feather',
    description: '回复 6 点气运。',
    effects: [effect('heal_hp', 6)],
  }),
  part('bifang', '毕方妖羽', 'tail', 'fire', 'bird', 12, 0, 0, '青羽有赤文', {
    parentId: 'feather',
    description: '清空已结算的基础护盾，每点转为 +0.08 倍率。',
    effects: [effect('consume_all_shield_for_mult', 0.08)],
  }),
  part('fuzhuHead', '四角灵鹿首', 'head', 'water', 'beast', 12, 20, 0, '白首有四角', {
    parentId: 'deer',
    description: '可唤醒真灵夫诸。',
  }),
  part('marsh', '洪荒泽首', 'head', 'water', 'beast', 16, 12, 0, '角生清泉', {
    parentId: 'deer',
    description: '每回合首次重转免费。',
    effects: [effect('free_respin', 1, 'on_spin_land')],
  }),
  part('zouwu', '驺吾神首', 'head', 'metal', 'beast', 26, 10, 0, '虎首而有五彩', {
    parentId: 'tiger',
    description: '下回合获得 1 枚额外锁魂钉。',
    effects: [effect('extra_lock', 1)],
  }),
  part('qiongqiHead', '穷奇凶首', 'head', 'metal', 'beast', 34, 0, 0, '毛如猬刺而声如犬', {
    parentId: 'tiger',
    extraGenus: 'eldritch',
    description: '兼具诡异科属。每个诡异部位使倍率 +0.8。',
    effects: [effect('eldritch_mult', 0.8)],
  }),

  // 额外掉落与特殊槽位
  part('dragonHead', '龙首', 'head', 'water', 'scale', 23, 6, 0.4, '髯长而有角', { tier: 'rare' }),
  part('thunderTail', '雷尾', 'tail', 'metal', 'scale', 14, 4, 0.8, '摆尾生雷', { tier: 'rare' }),
  part('ghost', '鬼面', 'head', 'earth', 'eldritch', 24, 0, 0.6, '面如傩鬼', { tier: 'rare' }),
  part('iron', '铜甲', 'body', 'metal', 'beast', 14, 20, 0, '铜甲覆身', { tier: 'rare' }),
  part('rot', '腐骨', 'body', 'earth', 'eldritch', 0, 0, 0, '身化腐骨', {
    tier: 'junk',
    description: '落槽时自损 5 点气运，本场结束移除。',
    effects: [effect('self_damage', 5, 'on_spin_land')],
  }),
  part('rock', '顽石', 'tail', 'earth', 'eldritch', 0, 0, 0, '形如石', {
    tier: 'junk',
    description: '不提供攻防，无法参与成形。',
  }),

  ...lateParts,
  ...transforms,
]
export const parts = byId<PartDefinition>(
  definitions.map((p) => (branches[p.id] ? { ...p, evolutions: branches[p.id] } : p)),
)

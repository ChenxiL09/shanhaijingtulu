import { moltNames } from './transformations'
import { ascendedEpithets } from './ascended'
// A creature's name is made of a distinguishing mark, a body and a species.
// Repeated part IDs at different reel positions therefore share one name.
export const epithets: Record<string, string> = {
  tiger: '金睛',
  fox: '霜耳',
  snake: '丹吻',
  deer: '双角',
  face: '人面',
  ghost: '鬼面',
  qingqiu: '青丘',
  witch: '惑心',
  zouwu: '五彩',
  qiongqiHead: '逆毛',
  dragonHead: '龙角',
  fuzhuHead: '四角',
  marsh: '灵泽',
  luwuHead: '九部',
  xiangliuHead: '九首',
  moonFox: '寒月',
  sheep: '羚',
  serpent: '蛇',
  turtle: '玄',
  horse: '风',
  beast: '岩',
  iron: '铠',
  dragon: '云',
  basilisk: '吞',
  obsidian: '墨',
  jadeShell: '玉',
  blaze: '焰',
  claw: '虎',
  fish: '鲛',
  brush: '狐',
  feather: '鸾',
  bone: '魈',
  phoenix: '凰',
  bifang: '鹤',
  thunderTail: '蛟',
  cinder: '雀',
  windClaw: '狰',
  torrent: '鲸',
  ...ascendedEpithets,
  ...moltNames,
}
export const gazetteer = {
  directions: ['东', '西南', '北', '东南', '西', '东北', '南', '西北'],
  distances: ['七十', '九十', '一百二十', '一百六十', '二百', '二百四十', '三百七十'],
  mountains: ['丹穴之山', '招摇之山', '青丘之山', '杻阳之山', '基山', '箕尾之山', '堂庭之山', '柢山', '柜山'],
}
export const speciesNameLimit = 12
export const spiritGoal = 3
export const talentBonus = {
  energy: 2,
  cards: 2,
  growth: 0.5,
  armor: 0.2,
  mult: 4.5,
  pierce: 0.35,
  spring: 6,
  ash: 2,
  anchor: 1.15,
}
export const talents = {
  soul: { name: '灵韵归宗', description: '以此真灵出击，下回合多得 2 点灵气，多抽 2 张牌。' },
  blood: { name: '血脉沸腾', description: '每次出击后，此真灵的基础倍率永久增加 0.5。' },
  armor: { name: '铜皮铁骨', description: '将此真灵本次伤害的 20% 化为护盾，抵御敌方反击。' },
  tail: { name: '长尾叠浪', description: '以此真灵出击，尾轴额外结算一次，可叠加赤金漆。' },
  pierce: { name: '破甲穿云', description: '此真灵的普通伤害中有 35% 直接穿过敌盾。' },
  spring: { name: '枯木逢春', description: '此真灵以双克打断敌招时，回复 6 点气运。' },
  ash: { name: '焚简饲灵', description: '出击后，本回合每弃置或耗尽一张牌，此真灵永久加 2 攻。' },
  anchor: { name: '镇岳锁魂', description: '以此真灵出击，每锁一根有效轴，伤害独立乘以 1.15。' },
  gale: { name: '御风再起', description: '此真灵出击后，下回合获 1 次免费重转，可与其他来源叠加。' },
} as const

export type TalentId = keyof typeof talents

// Three entries run north to south on the scroll: fire, ridge, water.
// Confluences let the player change lanes after each short stretch.
export const volumeNames = ['南山经', '西山经', '北山经', '大荒海内经']
export const chapters = [
  {
    layers: [
      ['blessing'],
      ['xingxing'],
      ['normal'],
      ['event', 'normal', 'elite'],
      ['altar', 'event', 'forge'],
      ['elite', 'elite', 'elite'],
      ['forge'],
      ['normal', 'elite', 'normal'],
      ['event', 'forge', 'altar'],
      ['altar'],
      ['boss'],
    ],
    bosses: ['xingtian', 'xingtian', 'qiongqi'],
    subheading: '招摇之山，临于西海。其上多桂，多金玉。',
  },
  {
    layers: [
      ['blessing'],
      ['normal'],
      ['event'],
      ['normal', 'elite', 'normal'],
      ['forge', 'altar', 'altar'],
      ['elite', 'normal', 'event'],
      ['elite', 'elite', 'elite'],
      ['forge'],
      ['normal', 'event', 'normal'],
      ['event', 'normal', 'forge'],
      ['normal', 'elite', 'normal'],
      ['altar'],
      ['boss'],
    ],
    bosses: ['taotie', 'luwu'],
    subheading: '昆仑之丘，实惟帝之下都，神陆吾司之。',
  },
  {
    layers: [
      ['blessing'],
      ['normal', 'normal', 'normal'],
      ['normal', 'elite', 'normal'],
      ['forge', 'normal', 'event'],
      ['altar', 'event', 'elite'],
      ['elite', 'elite', 'elite'],
      ['event'],
      ['forge'],
      ['normal', 'elite', 'normal'],
      ['altar'],
      ['boss'],
    ],
    bosses: ['gonggong', 'zhuyin'],
    subheading: '钟山之神，视为昼，瞑为夜，吹为冬，呼为夏。',
  },
  {
    layers: [['altar'], ['boss']],
    bosses: ['chaos'],
    subheading: '日凿一窍，七日而浑沌死。今欲凿之乎？',
  },
]
// Repeated entries encode relative weights, before exclusions.
export const wildlife = [
  { normal: ['lushu', 'lushu', 'lushu', 'yulu', 'yulu', 'gudiao'], elite: ['fox', 'gudiaoElite'] },
  {
    normal: ['baihu', 'baihu', 'zheng', 'zheng', 'cangfeng'],
    elite: ['dijiang', 'dijiang', 'dijiang', 'fox', 'gudiaoElite'],
  },
  {
    normal: ['xuanwu', 'zhuyan', 'zhujian', 'fei', 'qitu'],
    elite: ['xiangliu', 'xiangliu', 'xiangliu', 'xiangliu', 'dijiang'],
  },
]
export const gauntlet = ['xingxing', 'fox', 'xingtian']
export const trailNames = {
  blessing: '起卦赐福',
  forge: '天工铸炉',
  altar: '女娲造物坛',
  event: '山海奇遇',
  normal: '凡兽拦路',
  elite: '劫云精英',
  boss: '镇卷之神',
}
export const pathRules = {
  fire: { name: '火脉道', description: '火系进化进度翻倍，火攻增二成，水攻减三成。' },
  water: { name: '水脉道', description: '水系进化进度翻倍，每战胜利后回复 1 气运。', heal: 1 },
  ridge: { name: '昆山道', description: '山中多金，沿道每场战斗额外获得 8 妖丹。', gold: 8 },
}
export const spoils = {
  normal: { gold: 32, relics: [] },
  elite: { gold: 68, relics: ['xuanyuan', 'taiji', 'stone', 'scroll'] },
  boss: { gold: 100, relics: ['scroll', 'stone', 'taiji', 'xuanyuan'] },
}
export const offerings = {
  restRatio: 0.24,
  sealsRequired: 3,
  duplicateRelicMult: 0.15,
  sandboxHeal: 24,
  eliteMist: 1,
  rareCardLimit: 2,
  lampPrice: 180,
  cauldronPrice: 24,
  cauldronOdds: [0, 10, 25, 60],
}
export const prices = {
  part: 40,
  rare: 60,
  card: 30,
  relic: 90,
  reroll: 10,
  craft: 60,
  temper: 55,
}

export const blessings = [
  { id: 'coin', name: '聚财', description: '获得 30 枚妖丹。', amount: 30 },
  { id: 'life', name: '延寿', description: '气运上限与当前气运各增加 10。', amount: 10 },
  { id: 'card', name: '还真', description: '将一张「百变画皮」加入牌库。', cardId: 'wild' },
] as const

export const chapterBlessings = [
  blessings[2],
  { id: 'card', name: '借甲', cardId: 'ransom', description: '获得「敲山夺甲」，将敌方护盾转为基础攻击。' },
  {
    id: 'card',
    name: '借时',
    cardId: 'pledge',
    description: '获得「寅支卯粮」，预支 2 灵气，若斩杀则下战偿还。',
  },
] as const
export const boonsFor = (act: number) => [
  blessings[0],
  act <= 1
    ? blessings[1]
    : { ...blessings[1], price: 90, description: '献 90 妖丹，气运上限与当前气运各增加 10。' },
  chapterBlessings[act - 1] ?? blessings[2],
]
export type Trade = 'pin' | 'blood' | 'life' | 'melt'
function contract(trade: Trade, name: string, text: string) {
  return {
    trade,
    name,
    text,
    choices: [
      { id: 'coin', name: '立契', description: text, amount: 0 },
      { id: 'coin', name: '推辞', description: '留取妖丹 25，改日再会。', amount: 25 },
    ],
  } as const
}
export const stories = [
  {
    name: '夸父逐日',
    text: '河渭已涸。夸父拄杖而喘，问你可愿以一身江海，换他最后一步。',
    choices: [
      {
        id: 'staff',
        name: '倾泽相赠',
        description: '交出所有水系部位，获得夸父手杖。空位不足三槽时补入凡品。',
      },
      { id: 'rest', name: '循林而去', description: '采邓林之桃，回复 12 气运。', amount: 12 },
    ],
  },
  {
    name: '精卫填海',
    text: '赤足小鸟衔石而来。东海漫无边际，它却只问你，今日肯否同飞一程。',
    choices: [
      {
        id: 'stone',
        name: '负石渡海',
        description: '付出 6 气运，获得「偷天换日」。',
        amount: 6,
        cardId: 'pick',
      },
      { id: 'coin', name: '拾贝归山', description: '在潮退处寻得 35 枚妖丹。', amount: 35 },
    ],
  },
  {
    name: '神农尝百草',
    text: '赭鞭落处，一株两叶。神农道，青者安今夕，赤者延来日。',
    choices: [
      { id: 'rest', name: '代尝青叶', description: '为神农辨认药性，回复 14 气运。', amount: 14 },
      { id: 'life', name: '嚼赤叶', description: '气运上限与当前气运各增加 10。', amount: 10 },
    ],
  },
  {
    name: '羿射九日',
    text: '金乌坠地，流火未熄。羿将最后一支箭递给你，箭镞与尾羽，唯取其一。',
    choices: [
      { id: 'card', name: '折羽', description: '将一张「三头六臂」加入牌库。', cardId: 'triple' },
      { id: 'coin', name: '取金', description: '熔去箭镞，获得 42 枚妖丹。', amount: 42 },
    ],
  },
  {
    name: '女娲遗石',
    text: '五色石滚过山隙。裂缝里传来与你一模一样的心跳。',
    choices: [
      {
        id: 'omen',
        effect: 'patch',
        name: '补缺',
        description: '失去 6 气运，净化全部废槽。若无废槽，为第一枚躯槽刻上万象纹。',
      },
      { id: 'rest', name: '倚石听雨', description: '回复 9 气运。', amount: 9 },
    ],
  },
  {
    name: '青丘迷雾',
    text: '狐狸要借你的影子一用。归还时，影子多长了一颗头。',
    choices: [
      {
        id: 'omen',
        effect: 'copy',
        name: '借影',
        description: '用首轴第 1 槽的部位覆盖末槽，并继承较高的永久攻防。末槽附魔保留。',
      },
      { id: 'coin', name: '卖影', description: '得 28 妖丹。', amount: 28 },
    ],
  },
  {
    name: '鬼市易物',
    text: '摊主没有脸，只在白纸上画了一只眼，盯住你的脊梁。',
    choices: [
      {
        id: 'omen',
        effect: 'curse',
        name: '典骨',
        description: '躯轴最后一个可用槽化为顽石，换取一件未持有的随机铸炉法宝。',
      },
      { id: 'coin', name: '收摊', description: '带走 25 枚鬼钱，化为妖丹。', amount: 25 },
    ],
  },
  {
    name: '炼妖熔炉',
    text: '炉中人问，蜕下的骨，究竟还算不算自己？',
    choices: [
      {
        id: 'omen',
        effect: 'melt',
        name: '弃骨',
        description: '凿去首个可删废槽，若无则凿最长轴末槽。本局加算倍率 +0.35。',
      },
      { id: 'rest', name: '温酒', description: '回复 10 气运。', amount: 10 },
    ],
  },
  {
    name: '不周残碑',
    text: '天柱已折，碑文仍悬在空中。每一笔都有千钧重。',
    choices: [
      {
        id: 'omen',
        effect: 'vow',
        name: '背碑',
        description: '削去 10 点气运上限，换 2 悟点。当前气运不超过新上限。',
      },
      { id: 'coin', name: '拓文', description: '卖拓本，得 32 妖丹。', amount: 32 },
    ],
  },
  {
    name: '瑶池仙露',
    text: '西王母斟下两杯清露，一杯照人，一杯照兽。',
    choices: [
      {
        id: 'omen',
        effect: 'cleanse',
        name: '洗髓',
        description: '以 22 妖丹，为每轴首个能进化的部位推进第一分支一次。到达门槛立即进化。',
      },
      { id: 'rest', name: '饮露', description: '回复 16 气运。', amount: 16 },
    ],
  },
  {
    name: '九幽契约',
    text: '司命翻开空白的一页。墨锭尚未化开，纸上已有血字。',
    choices: [
      {
        id: 'omen',
        effect: 'stake',
        name: '押尾',
        description: '尾轴末槽掷签。六成刻赤金漆并永久攻 +10，四成化为顽石。',
      },
      { id: 'life', name: '焚契', description: '气运上限与当前气运各加 6。', amount: 6 },
    ],
  },
  {
    name: '天工秘匣',
    text: '木匣里响了三声。老匠人说，它记得初遇时的每一齿。',
    choices: [
      {
        id: 'omen',
        effect: 'forge',
        name: '重铸',
        description: '以 28 妖丹把首、躯、尾三个末槽分别重铸为同轴珍稀部位，保留附魔。',
      },
      { id: 'coin', name: '拆匣', description: '卖去铜齿，得 34 妖丹。', amount: 34 },
    ],
  },
  {
    name: '扶桑神木',
    text: '十日栖枝，唯余一枚未冷的金卵。',
    choices: [
      { id: 'omen', effect: 'sun', name: '孵日', description: '燃去 8 气运，将尾轴第 1 槽蜕为凤凰真羽。' },
      { id: 'rest', name: '纳凉', description: '回复 10 气运。', amount: 10 },
    ],
  },
  {
    name: '归墟渔翁',
    text: '老人钓起一轮残月，说海中从不缺水，缺的是肯松手的人。',
    choices: [
      {
        id: 'omen',
        effect: 'fish',
        name: '放流',
        description: '将牌库末牌放回海中，取回 48 妖丹。至少保留六张手牌。',
      },
      { id: 'coin', name: '买舟', description: '顺流拾取 18 妖丹。', amount: 18 },
    ],
  },
  {
    name: '邓林返照',
    text: '昔日你曾倾水相赠。如今邓林蔽日，树中生出一枚金纹，正是夸父杖上被你握过的那一段。',
    choices: [
      {
        id: 'omen',
        effect: 'forest',
        name: '纳日入轮',
        description: '首轴首个可用槽永久 +9 攻。空附魔位再刻太初墨。',
      },
      { id: 'life', name: '饮邓林泉', description: '气运和上限增加 12。', amount: 12 },
    ],
  },
  {
    name: '东海露脊',
    text: '精卫衔来了当年你替她背负的那块石头。海水退下三尺，石缝里长着一根青羽。',
    choices: [
      {
        id: 'omen',
        effect: 'jadeWing',
        name: '折浪归羽',
        description: '尾轴首个可用槽永久 +8 盾。空附魔位再刻青冥羽。',
      },
      { id: 'coin', name: '取海中砂', description: '拾得 90 妖丹。', amount: 90 },
    ],
  },
  {
    name: '百草成丹',
    text: '你尝过的青叶在药圃开出白花。神农拈起一点朱砂，指尖还带着当年那一叶苦味。',
    choices: [
      {
        id: 'omen',
        effect: 'elixir',
        name: '以药点金',
        description: '淬炼牌库中第一张可强化的天命。若已全部淬炼，得 80 妖丹。',
      },
      { id: 'rest', name: '吞服灵丹', description: '回复 36 气运。', amount: 36 },
    ],
  },
  {
    name: '羿弓回响',
    text: '那支折羽的箭飞过两卷山河，射中一簇雷云。羿循声而来，将弓弦上的雷火一并交还。',
    choices: [
      {
        id: 'omen',
        effect: 'bolt',
        name: '引雷为弦',
        description: '躯轴首个可用槽永久 +8 攻。空附魔位再刻玄雷印。',
      },
      { id: 'coin', name: '铸日为金', description: '熔得 90 妖丹。', amount: 90 },
    ],
  },
  contract('pin', '断钉铸双金', '每回合永久少一钉，为所选槽补齐双印，优先太初墨与赤金漆。'),
  contract('blood', '血祭极简轴', '同一轴仅留选定的两槽。此后每战开局失 8 气运。'),
  contract('life', '借寿催神', '气运上限永久 −15，任选两个部位立即分支蜕变，另得一件稀有法宝。'),
  contract('melt', '熔宝为尊', '献尽普通法宝，熔铸混沌百宝鉴。至少两件，每件使伤害独立 ×1.22。'),
] as const
// First-choice favours point at the corresponding return encounter. The
// latter can appear only after crossing the chapter boundary.
export const returningStories: Record<number, number> = { 0: 14, 1: 15, 2: 16, 3: 17 }
export const originalStories = stories
  .map((_, i) => i)
  .filter((i) => !Object.values(returningStories).includes(i))
export type Boon =
  | ReturnType<typeof boonsFor>[number]
  | (typeof chapterBlessings)[number]
  | (typeof blessings)[number]
  | (typeof stories)[number]['choices'][number]

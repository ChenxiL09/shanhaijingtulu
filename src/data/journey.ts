// A two-entry column splits the trail into its fire and water branches.
// A single-entry column rejoins them. Combat entries name the enemy or pool.
export const volumeNames = ['南山经', '西山经', '北山经', '大荒海内经']
export const chapters = [
  {
    layers: [
      ['blessing'],
      ['xingxing'],
      ['lushu'],
      ['event', 'gudiao'],
      ['altar', 'forge'],
      ['fox', 'gudiaoElite'],
      ['forge'],
      ['yulu'],
      ['event'],
      ['altar'],
      ['boss'],
    ],
    bosses: ['xingtian', 'xingtian', 'qiongqi'],
    subheading: '招摇之山，临于西海。其上多桂，多金玉。',
  },
  {
    layers: [
      ['blessing'],
      ['baihu'],
      ['event'],
      ['zheng'],
      ['forge', 'altar'],
      ['cangfeng', 'event'],
      ['dijiang', 'dijiang'],
      ['forge'],
      ['baihu'],
      ['event'],
      ['zheng'],
      ['altar'],
      ['boss'],
    ],
    bosses: ['taotie', 'luwu'],
    subheading: '昆仑之丘，实惟帝之下都，神陆吾司之。',
  },
  {
    layers: [
      ['blessing'],
      ['xuanwu'],
      ['zhuyan'],
      ['forge', 'event'],
      ['altar', 'xuanwu'],
      ['xiangliu', 'xiangliu'],
      ['event'],
      ['forge'],
      ['zhuyan'],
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
  relicId: 'taiji',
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
      { id: 'rest', name: '服青叶', description: '立即回复 14 气运。', amount: 14 },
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
] as const
export type Boon =
  | ReturnType<typeof boonsFor>[number]
  | (typeof chapterBlessings)[number]
  | (typeof blessings)[number]
  | (typeof stories)[number]['choices'][number]

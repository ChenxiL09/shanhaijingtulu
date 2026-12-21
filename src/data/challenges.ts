/** Every trial is self-contained. Its seed, reels, deck and conditions travel together. */
export const challengeTitle = '问道三十六关'
export const challengeChapters = [
  '初识造化',
  '借势改命',
  '寻访真灵',
  '物竞天择',
  '逆转乾坤',
  '大荒问道',
  '外篇·十灵问道',
]
export const challengeChapter = (level: number) =>
  Math.min(Math.floor((level - 1) / 5), challengeChapters.length - 1)
export const outerRules = '出牌、重转、锁轴、解锁各算一次。每回首转与牌内连动不计。'

export type Objective =
  | 'strike'
  | 'pair'
  | 'pure'
  | 'cycle'
  | 'mixed'
  | 'guard'
  | 'break'
  | 'counter'
  | 'trapped'
  | 'devour'
  | 'fuzhu'
  | 'fox'
  | 'yinglong'
  | 'fenghuang'
  | 'bifang'
  | 'xuanwu'
  | 'qiongqi'
  | 'baize'
  | 'qilin'
  | 'damage'
  | 'custom'
  | 'evolve'
  | 'stun'
  | 'unseen'
  | 'reverse'
  | 'day'
  | 'night'
  | 'relic'
  | 'doubleLock'
  | 'bleed'
  | 'discard'
  | 'repair'
  | 'variety'
  | 'seal'
  | 'mult'

export const objectiveText: Record<Objective, string> = {
  strike: '出击',
  pair: '同源异种',
  pure: '纯血大妖',
  cycle: '五行相生',
  mixed: '杂交凡种',
  guard: '单回合护盾',
  break: '双轴克敌',
  counter: '五行克制',
  trapped: '镇魂锁',
  devour: '饕餮吞盾',
  fuzhu: '唤出夫诸',
  fox: '唤出九尾天狐',
  yinglong: '唤出应龙',
  fenghuang: '唤出凤凰',
  bifang: '唤出毕方',
  xuanwu: '唤出玄武',
  qiongqi: '唤出穷奇',
  baize: '唤出白泽',
  qilin: '唤出麒麟',
  damage: '单击伤害',
  custom: '自创真灵出击',
  evolve: '部位进化',
  stun: '完成陆吾律令',
  unseen: '盲转克敌',
  reverse: '逆序出击',
  day: '白昼出击',
  night: '黑夜出击',
  relic: '三头六臂',
  doubleLock: '锁两轴重转',
  bleed: '祭血吞灵',
  discard: '再造乾坤',
  repair: '缝首还魂',
  variety: '不同牌型',
  seal: '原典真灵出击',
  mult: '成形倍率',
}

export type Bonus =
  | 'spins'
  | 'cards'
  | 'hp'
  | 'damage'
  | 'guard'
  | 'turns'
  | 'break'
  | 'pure'
  | 'cycle'
  | 'seal'
  | 'locks'
  | 'changes'
export interface Challenge {
  level: number
  name: string
  description: string
  tactic: string
  enemyId: string
  seed: number
  machineId: string
  rating: [string, string, string]
  deck: string[]
  reels: string[][]
  hp: number
  shield: number
  vitality: number
  objective: Objective
  target: number
  limit: number
  par: number
  bonus: Bonus
  amount: number
  relics: string[]
  doubled: string[]
  primed: string[]
}

const shell = ['tiger fox deer', 'sheep horse serpent', 'claw fish brush']
const forge = ['ghost face tiger snake', 'sheep beast serpent horse', 'claw feather bone brush']
const spirits = ['fox deer snake face', 'horse dragon sheep beast', 'brush fish claw thunderTail']
const ascent = [
  'tiger deer fox face',
  'iron horse sheep serpent',
  'claw fish brush bone',
  'plume wings axe swift',
]
const summit = [
  'dragonHead fox ghost face',
  'dragon horse obsidian sheep',
  'thunderTail brush bone claw',
  'axe iceWing dijiangWing wings',
  'meteor thunder drought night',
]
const tactics = 'nudge gather lock nudge'
const miracles = 'nudge pick wild gather'
const finalDeck = 'wild pick nudge gather triple blood'
const provisions = ['xuanyuan', 'taiji', 'scroll']
type Extra = Partial<Pick<Challenge, 'machineId' | 'shield' | 'vitality' | 'relics' | 'doubled' | 'primed'>>
const bonusLabels: Record<Bonus, (n: number) => string> = {
  spins: (n) => '转动不超过 ' + n + ' 次',
  cards: (n) => '出牌不超过 ' + n + ' 张',
  hp: (n) => '剩余气运至少 ' + n,
  damage: (n) => '单击伤害达 ' + n,
  guard: (n) => '单回合护盾达 ' + n,
  turns: (n) => n + ' 回合内击败',
  break: (n) => '双轴克敌 ' + n + ' 次',
  pure: (n) => '纯血大妖 ' + n + ' 次',
  cycle: (n) => '五行相生 ' + n + ' 次',
  seal: (n) => '原典真灵出击 ' + n + ' 次',
  changes: (n) => '改命不超过 ' + n + ' 次',
  locks: (n) => '出击时累计锁 ' + n + ' 轴',
}

export function targetText(objective: Objective, target: number) {
  if (objective === 'strike') return '击败敌人'
  if (objective === 'variety') return '打出 ' + target + ' 种牌型'
  const name = objectiveText[objective]
  return ['guard', 'damage', 'devour', 'mult'].includes(objective)
    ? name + '达 ' + target
    : name + ' ' + target + ' 次'
}

function test(
  level: number,
  name: string,
  enemyId: string,
  seed: number,
  hp: number,
  reels: string[],
  deck: string,
  objective: Objective,
  target: number,
  par: number,
  bonus: Bonus,
  amount: number,
  tactic: string,
  extra: Extra = {},
): Challenge {
  const limit = Math.max(par + 2, Math.ceil(par * 1.5))
  const description = targetText(objective, target)
  return {
    level,
    name,
    enemyId,
    seed,
    hp,
    reels: reels.map((r) => r.split(' ')),
    deck: deck.split(' '),
    description,
    tactic,
    objective,
    target,
    limit,
    par,
    bonus,
    amount,
    rating: [
      limit + ' 回合内获胜' + (objective === 'strike' ? '' : '并达到目标'),
      bonusLabels.turns(par),
      bonusLabels[bonus](amount),
    ],
    machineId: 'bronze',
    shield: 0,
    vitality: 75,
    relics: [],
    doubled: [],
    primed: [],
    ...extra,
  }
}

// The first five exercises isolate a mechanic. Later scrolls combine it with
// a hard counter, a restricted hand, a promoted lineage or an enemy phase.
export const challenges: Challenge[] = [
  test(
    1,
    '初啼',
    'xingxing',
    101,
    65,
    shell,
    tactics,
    'strike',
    1,
    1,
    'cards',
    1,
    '先看预期伤害。聚灵诀选攻，能把基础攻送进倍率。',
  ),
  test(
    2,
    '同气',
    'lushu',
    102,
    84,
    ['tiger fox snake', 'turtle sheep serpent', 'feather bone fish'],
    tactics,
    'pair',
    1,
    2,
    'spins',
    3,
    '两轴同五行或同科属即成。同类太多会升为纯血。',
  ),
  test(
    3,
    '百兽归宗',
    'xingxing',
    103,
    126,
    shell,
    'lock nudge nudge gather',
    'pure',
    1,
    1,
    'cards',
    2,
    '白马、羊身都属走兽。拨走鱼尾，试试三轴同科属。',
  ),
  test(
    4,
    '甲如磐石',
    'lushu',
    104,
    140,
    ['deer fox tiger', 'turtle sheep horse', 'fish claw brush'],
    tactics,
    'guard',
    70,
    2,
    'hp',
    65,
    '鹿首、旋龟甲和鱼尾都属水。先锁躯轴，护盾才能吃满倍率。',
  ),
  test(
    5,
    '一脉相生',
    'gudiao',
    105,
    175,
    ['fox face snake', 'serpent beast sheep', 'bone fish feather'],
    'nudge nudge gather lock',
    'cycle',
    1,
    2,
    'cards',
    4,
    '按首、躯、尾拼出木火土，或土金水。三轴同科属会覆盖相生。',
  ),

  test(
    6,
    '双钉定命',
    'lushu',
    106,
    165,
    shell,
    'lock bind gather nudge',
    'doubleLock',
    1,
    2,
    'spins',
    3,
    '先锁定两件走兽部位，再单转一轴。九幽锁魂可补锁并增幅。',
  ),
  test(
    7,
    '截流',
    'gudiao',
    307,
    205,
    forge,
    'nudge wild lock gather',
    'break',
    1,
    2,
    'hp',
    70,
    '看敌人的五行弱点。已有一轴克敌，另一轴可用画皮补足。',
  ),
  test(
    8,
    '四两千斤',
    'baihu',
    108,
    240,
    forge,
    'triple nudge gather lock',
    'damage',
    180,
    2,
    'cards',
    3,
    '鬼面的基础攻最高，先定首，再叠加三头六臂。',
  ),
  test(
    9,
    '狐疑',
    'fox',
    109,
    270,
    forge,
    'lock nudge bind gather',
    'trapped',
    1,
    3,
    'locks',
    2,
    '用镇魂锁守住妖狐觊觎的轴，自己的锁魂钉留给重转。',
  ),
  test(
    10,
    '借火还魂',
    'gudiaoElite',
    110,
    310,
    forge,
    'gather remake nudge lock',
    'discard',
    1,
    3,
    'spins',
    5,
    '锁下好部位，越早打出再造乾坤，能弃掉的牌越多。',
  ),

  test(
    11,
    '吞月',
    'baihu',
    111,
    465,
    spirits,
    miracles,
    'devour',
    75,
    2,
    'cards',
    4,
    '人面、羊身、虎尾齐备时，敌盾会加入你的基础攻击。',
    { shield: 75 },
  ),
  test(
    12,
    '大泽回春',
    'zheng',
    112,
    335,
    spirits,
    miracles,
    'fuzhu',
    1,
    3,
    'guard',
    85,
    '锁躯突破盾限，用鹿首、白马躯、鱼尾唤雨。画皮可补一处。',
  ),
  test(
    13,
    '青丘故梦',
    'fox',
    113,
    410,
    spirits,
    'wild lock nudge pick gather bind',
    'fox',
    1,
    3,
    'hp',
    68,
    '白狐首配白马躯与狐尾。留一张锁，保住将被拨动的部位。',
    { machineId: 'fox' },
  ),
  test(
    14,
    '雷过九天',
    'gudiaoElite',
    214,
    510,
    spirits,
    miracles,
    'yinglong',
    1,
    3,
    'damage',
    300,
    '用蛇首、蛟躯和雷尾唤龙。真雷可穿盾，但要先撑过反击。',
    { shield: 65 },
  ),
  test(
    15,
    '刑天断章',
    'xingtian',
    115,
    640,
    spirits,
    'nudge wild pick gather lock',
    'repair',
    1,
    4,
    'seal',
    1,
    '起手缝首还魂，或让躯轴独挑大梁再修复。留意半血后的护盾。',
    { machineId: 'fox', relics: ['xuanyuan'] },
  ),

  test(
    16,
    '风生双翼',
    'zheng',
    116,
    525,
    ascent,
    'triple nudge bind lock',
    'relic',
    1,
    3,
    'damage',
    300,
    '将三头六臂与刑天干戚叠加，一颗虎首能反复结算。',
  ),
  test(
    17,
    '浴火重生',
    'baihu',
    117,
    575,
    ['snake fox tiger', 'serpent horse iron', 'feather bone claw', 'dijiangWing swift axe'],
    'wild pick nudge gather',
    'evolve',
    1,
    3,
    'hp',
    70,
    '凡鸟尾距化凤只差一次。让它与火行同台，红羽会为你续命。',
    { primed: ['feather'] },
  ),
  test(
    18,
    '逆善而行',
    'qiongqi',
    118,
    650,
    ascent,
    'nudge nudge gather pick',
    'mixed',
    1,
    4,
    'cards',
    7,
    '人面、赤蛇躯、虎尾互不相似。穷奇受到杂交凡种的伤害更高。',
  ),
  test(
    19,
    '血契',
    'dijiang',
    119,
    850,
    ascent,
    'blood triple pick nudge',
    'bleed',
    2,
    4,
    'damage',
    360,
    '主动献血以补足两张高费牌的灵气。盲转时尽量留盾。',
    { relics: ['taiji'] },
  ),
  test(
    20,
    '命名之权',
    'taotie',
    120,
    980,
    ['tiger tiger ghost', 'horse horse horse', 'claw claw feather', 'swift plume wings'],
    'nudge pick gather lock',
    'custom',
    1,
    5,
    'hp',
    56,
    '归墟邪匣只需同一组合两次。第三次用其作战，别连续锁同一槽。',
    { machineId: 'abyss' },
  ),

  test(
    21,
    '一纸律令',
    'luwu',
    121,
    1200,
    ['fox deer face', 'serpent sheep beast', 'bone fish brush', 'plume iceWing swift'],
    'pick nudge gather wild',
    'stun',
    1,
    4,
    'guard',
    95,
    '盾令优先加盾，相生令试木火土。达成律令可令本击翻倍。',
    { relics: ['taiji'] },
  ),
  test(
    22,
    '以盲为明',
    'dijiang',
    222,
    1400,
    summit,
    'lock nudge pick wild',
    'unseen',
    1,
    4,
    'hp',
    65,
    '第二回合帝江属土。看色泽找木，留一张画皮补克制。',
    { relics: ['xuanyuan'] },
  ),
  test(
    23,
    '太极回环',
    'xuanwu',
    423,
    1600,
    summit,
    'respin lock bind gather',
    'mult',
    4,
    4,
    'break',
    1,
    '太极阴阳鱼让每次重转都增攻。倍率不足时，寻找腾云蛟躯。',
    { relics: ['taiji'], shield: 180 },
  ),
  test(
    24,
    '众生相',
    'zhuyan',
    124,
    1900,
    summit,
    miracles,
    'variety',
    3,
    5,
    'cards',
    9,
    '同源、纯血和真灵都算不同牌型。太早打出绝杀会错过集齐三种的机会。',
    { relics: ['taiji'] },
  ),
  test(
    25,
    '群龙无首',
    'xingtian',
    125,
    2100,
    summit,
    'nudge wild triple pick lock',
    'seal',
    2,
    5,
    'hp',
    60,
    '断首时先稳住护盾，修复后连续唤出真灵。刑天的战甲可喂给饕餮。',
    { machineId: 'fox', relics: ['taiji', 'scroll'] },
  ),

  test(
    26,
    '九曲回潮',
    'xiangliu',
    126,
    2500,
    summit,
    finalDeck,
    'guard',
    165,
    5,
    'break',
    1,
    '先锁高盾躯干，再找能重演躯轴的朔风翼。护盾目标与克制可以兼得。',
    { machineId: 'fox', relics: ['xuanyuan', 'taiji'] },
  ),
  test(
    27,
    '沉天',
    'gonggong',
    127,
    3200,
    summit,
    finalDeck,
    'reverse',
    2,
    6,
    'hp',
    55,
    '天倾之后从尾到首结算，雷尾的护盾会先计入蛟躯。逆序至少出击两次。',
    { machineId: 'fox', relics: provisions },
  ),
  test(
    28,
    '长夜将明',
    'zhuyin',
    128,
    3900,
    summit,
    'nudge gather lock respin',
    'night',
    2,
    7,
    'damage',
    1000,
    '每转一次都会改变昼夜。先在夜里守住两次，再用白昼收尾。',
    { relics: [...provisions, 'oil'], doubled: ['ghost', 'dragon'] },
  ),
  test(
    29,
    '判若昼夜',
    'zhuyin',
    129,
    4600,
    summit,
    'wild pick lock triple',
    'day',
    3,
    5,
    'hp',
    18,
    '白昼无法得盾。维持白昼出击需偶数次转动，双轴克敌可以免受反击。',
    { relics: provisions, doubled: ['dragon', 'face'], vitality: 92 },
  ),
  test(
    30,
    '重开天地',
    'chaos',
    130,
    9999,
    summit,
    finalDeck,
    'damage',
    1650,
    7,
    'seal',
    1,
    '初阶古方倍率减半，终结技仍有效。二阶避开旧方，锁同形或双克破镜。',
    { machineId: 'fox', relics: [...provisions, 'stone'], doubled: ['ghost', 'dragon'], vitality: 95 },
  ),
  // Outer chapter. The opening spin and a strike are compulsory actions.
  // Count each *manual* intervention once, including a lock or unlock, but
  // never charge again for the chained spins/locks produced by a card.
  test(
    31,
    '丹穴余烬',
    'xuanwu',
    24,
    81,
    ['fox snake tiger deer', 'turtle sheep horse serpent', 'feather phoenix claw brush'],
    'tempest+ nudge+ abdicate',
    'fenghuang',
    1,
    1,
    'changes',
    2,
    '玄甲密不透风。凤凰穿盾灼烧 45，每个火部位再添 12。先让狂轮停稳，再补缺口。',
    { shield: 1250, relics: ['oil'] },
  ),
  test(
    32,
    '独足焚城',
    'qitu',
    223,
    60,
    ['tiger ghost face', 'horse sheep iron', 'fish claw bifang'],
    'almanac+ tide+ marrow',
    'bifang',
    1,
    1,
    'changes',
    2,
    '毕方燃尽基础盾，每点化作 2 点穿盾伤害。定轨留下的锁，也可随潮换成护盾。',
    { shield: 3300 },
  ),
  test(
    33,
    '龟蛇听钟',
    'zhujian',
    79,
    360,
    ['snake deer ghost', 'horse jadeShell sheep', 'fish claw brush'],
    'almanac bellCast+ ransom',
    'xuanwu',
    1,
    1,
    'changes',
    2,
    '玄武用总盾的六成反震。锁躯能解除护盾倍率上限，铜钟只能敲响已锁的部位。',
    { shield: 2400 },
  ),
  test(
    34,
    '负石折翼',
    'luwu',
    5,
    1500,
    ['fox tiger deer', 'obsidian horse sheep', 'claw fish bone rock', 'plume iceWing wings'],
    'spoil+ ransomStone+ escrow',
    'qiongqi',
    1,
    1,
    'changes',
    2,
    '穷奇无视敌盾。三件成灵的部位都要保全，能否先喂大不入古方的部位，再舍弃它？',
    { shield: 1800 },
  ),
  test(
    35,
    '百魅无形',
    'fox',
    506,
    260,
    ['face snake deer', 'iron horse sheep', 'windClaw fish bone'],
    'gamble+ escrow marrow',
    'baize',
    1,
    1,
    'changes',
    2,
    '白泽现身，妖狐便无法换槽。孤注一掷须无转可用，存下转数也能让轮盘见底。',
  ),
  test(
    36,
    '仁足留痕',
    'gonggong',
    178,
    335,
    ['deer fox tiger', 'horse iron sheep', 'bone claw brush'],
    'etch almanac+ marrow+',
    'qilin',
    2,
    2,
    'changes',
    3,
    '两度唤出麒麟。上回到过的槽位会长出新力，留影能让一轴跨过天倾仍锁定原处。',
    { machineId: 'kunlun' },
  ),
]

// Optional side goals in the campaign unlock extra draft options. They never
// replace the normal victory condition.
export const feats: Record<string, { objective: Objective; target: number }> = {
  xingxing: { objective: 'counter', target: 1 },
  lushu: { objective: 'guard', target: 30 },
  gudiao: { objective: 'pure', target: 1 },
  gudiaoElite: { objective: 'damage', target: 215 },
  fox: { objective: 'break', target: 1 },
  baihu: { objective: 'cycle', target: 1 },
  zheng: { objective: 'mult', target: 3 },
  dijiang: { objective: 'variety', target: 2 },
  xuanwu: { objective: 'guard', target: 100 },
  zhuyan: { objective: 'seal', target: 1 },
  zhujian: { objective: 'break', target: 1 },
  fei: { objective: 'counter', target: 2 },
  qitu: { objective: 'guard', target: 74 },
  xiangliu: { objective: 'damage', target: 1300 },
}

export function canEnterChallenge(stars: Record<number, number>, level: number) {
  if (!Number.isInteger(level) || level < 1 || level > challenges.length) return false
  const required = level >= 31 ? 5 : level - 1
  return challenges.slice(0, required).every((q) => stars[q.level] > 0)
}

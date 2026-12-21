// The two thresholds apply to total health and scale with the fifth trial.
export const bossRules = {
  releaseDamage: 250,
  consecutiveLocks: 2,
  lawShield: 60,
  lawGuard: 18,
  dayDamage: 1.5,
  nightDamage: 0.5,
  nightShield: 2,
  mirrorHealth: 5000,
  finalHealth: 2500,
  thirdStageTrial: 12,
} as const

export const prologues = [
  '南山有木，其文如篆。取一枝以为轴，百兽乃得其形。',
  '西极流沙，日沉昆仑。钟磬绝响，独闻玉关叩齿声。',
  '北溟无岸，大雪封潮。一灯行于冰下，照万古未瞑之目。',
  '天未有极，地未有名。谁执六爻分清浊，谁以此身补山河。',
] as const
type Verses = { enter: string; shift: string; fall: string }
export const bossVerses: Record<string, Verses> = {
  xingtian: {
    enter: '帝断吾首，埋之常羊。吾来索之。',
    shift: '无首何妨，干戚犹在！',
    fall: '干戚入土，明岁当生为木。',
  },
  qiongqi: { enter: '善者在东，吾闻其骨香。', shift: '忠言逆耳，且啖其心！', fall: '逆风折翼，乃知归路。' },
  taotie: {
    enter: '鼎中无物，借汝一身充之。',
    shift: '五内皆空，山河犹可吞！',
    fall: '食尽天下，余此一口饥。',
  },
  luwu: {
    enter: '吾司帝囿，九门各有其律。',
    shift: '九尾齐指，天刑可逃乎？',
    fall: '关符已裂，昆仑自此无扃。',
  },
  gonggong: { enter: '天柱犹在，吾怒何曾平。', shift: '一触不周，百川皆倒！', fall: '水归其壑，天缺谁缝？' },
  zhuyin: {
    enter: '千载为一息，汝来正逢长夜。',
    shift: '瞑目为晦，视而为明。',
    fall: '烛火既灭，东方自白。',
  },
  chaos: {
    enter: '昔有七窍，皆人所凿。今又何求？',
    shift: '汝之所造，即吾之相。',
    fall: '镜中万象，今还汝山海。',
  },
}

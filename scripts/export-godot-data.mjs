import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { parts, initialSlots } from '../src/data/act1Parts'
import { lateParts } from '../src/data/lateParts'
import { ascendedParts, ascendedIds, inlays, ascendedEpithets } from '../src/data/ascended'
import { transforms, branches, moltNames } from '../src/data/transformations'
import { recipes } from '../src/data/recipes'
import { cards, initialDeck, machineCard, isUpgradeable } from '../src/data/act1Cards'
import { arcanaIds } from '../src/data/arcana'
import { enemies } from '../src/data/act1Enemies'
import { bossRules, prologues, bossVerses } from '../src/data/bossRules'
import { enchants, relics, circulatingRelics, machines, trials, resonances } from '../src/data/equipment'
import { rules, elementNames, genusNames, axisNames, tierNames } from '../src/data/rules'
import { epithets, gazetteer, speciesNameLimit, spiritGoal, talentBonus, talents } from '../src/data/naming'
import {
  volumeNames,
  chapters,
  wildlife,
  gauntlet,
  trailNames,
  pathRules,
  spoils,
  offerings,
  prices,
  blessings,
  chapterBlessings,
  stories,
  returningStories,
} from '../src/data/journey'
import {
  challengeTitle,
  challengeChapters,
  outerRules,
  objectiveText,
  challenges,
  feats,
} from '../src/data/challenges'
import { terraces, towerRules, stairways } from '../src/data/tower'
import { conquers, weakness, tactics, campaignRules, patterns, wardedEnemies, openingArmor, highlandEnemies } from '../src/data/duels'
import { skeletons, feet, jointByAxis } from '../src/ui/rig/poseSpec'
import { arcanaArt } from '../src/ui/arcanaArt'
import { partEngraving } from '../src/ui/beastInlay'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, 'godot/data')
const artDir = join(root, 'godot/assets/art')
const cardsDir = join(root, 'godot/assets/cards')
const inlaysDir = join(root, 'godot/assets/inlays')

for (const d of [dataDir, artDir, cardsDir, inlaysDir]) mkdirSync(d, { recursive: true })

const save = (name, value) => {
  writeFileSync(join(dataDir, name), JSON.stringify(value, null, 2))
}

// 1. Export all canonical game data tables
save('rules.json', { rules, elementNames, genusNames, axisNames, tierNames })

save('parts.json', {
  initialSlots,
  parts,
  partOrder: Object.keys(parts),
  latePartIds: lateParts.map((p) => p.id),
  ascendedIds,
  inlays,
  ascendedEpithets,
  moltNames,
  branches,
  transformIds: transforms.map((p) => p.id),
})

save('recipes.json', { recipes, order: Object.keys(recipes) })

const upgradeable = Object.keys(cards).filter((id) => !id.endsWith('+') && isUpgradeable(id))
save('cards.json', {
  initialDeck,
  cards,
  cardOrder: Object.keys(cards),
  arcanaIds,
  upgradeable,
  machineCards: {
    bronze: machineCard('bronze'),
    fox: machineCard('fox'),
    kunlun: machineCard('kunlun'),
    abyss: machineCard('abyss'),
    sky: machineCard('sky'),
  },
})

save('enemies.json', {
  enemies,
  enemyOrder: Object.keys(enemies),
  bossRules,
  prologues,
  bossVerses,
})

save('equipment.json', {
  enchants,
  relics,
  relicOrder: Object.keys(relics),
  circulatingRelics,
  machines,
  machineOrder: Object.keys(machines),
  trials,
  resonances,
})

save('naming.json', {
  epithets,
  gazetteer,
  speciesNameLimit,
  spiritGoal,
  talentBonus,
  talents,
})

save('journey.json', {
  volumeNames,
  chapters,
  wildlife,
  gauntlet,
  trailNames,
  pathRules,
  spoils,
  offerings,
  prices,
  blessings,
  chapterBlessings,
  stories,
  returningStories,
})

save('challenges.json', {
  challengeTitle,
  challengeChapters,
  outerRules,
  objectiveText,
  challenges,
  feats,
})

save('tower.json', { terraces, towerRules, stairways })

save('duels.json', {
  conquers,
  weakness,
  tactics,
  campaignRules,
  patterns,
  wardedEnemies: Array.from(wardedEnemies),
  openingArmor,
  highlandEnemies: Array.from(highlandEnemies),
})

save('pose_spec.json', { skeletons, feet, jointByAxis })

// 2. Copy lossless originals from art-backup (preferred for GPU shader cel-ink processing!)
//    Fallback to public/art if a file only exists there.
const backup = join(root, 'art-backup')
const pub = join(root, 'public/art')
const copyTree = (srcRoot, sub) => {
  const src = join(srcRoot, sub)
  if (!existsSync(src)) return
  const dst = join(artDir, sub)
  mkdirSync(dst, { recursive: true })
  for (const name of readdirSync(src)) {
    if (!name.endsWith('.webp')) continue
    cpSync(join(src, name), join(dst, name))
  }
}
for (const sub of ['parts', 'foes', 'spirits', 'wheels', 'items']) {
  copyTree(backup, sub)
  // Fill any missing assets from public/art
  const pSub = join(pub, sub)
  if (existsSync(pSub)) {
    const dSub = join(artDir, sub)
    mkdirSync(dSub, { recursive: true })
    for (const name of readdirSync(pSub)) {
      if (!name.endsWith('.webp')) continue
      if (!existsSync(join(dSub, name))) cpSync(join(pSub, name), join(dSub, name))
    }
  }
}
for (const single of ['beast.webp', 'wheel.webp']) {
  const src = existsSync(join(backup, single)) ? join(backup, single) : join(pub, single)
  if (existsSync(src)) cpSync(src, join(artDir, single))
}

// 3. Rasterize all SVG card engravings at 540x420 transparent PNG
const baseCardIds = Object.keys(cards).filter((id) => !id.endsWith('+'))
let cardPngCount = 0
for (const id of baseCardIds) {
  const dataUrl = arcanaArt(id)
  if (!dataUrl || !dataUrl.startsWith('data:image/svg+xml,')) continue
  const svgStr = decodeURIComponent(dataUrl.slice('data:image/svg+xml,'.length))
  await sharp(Buffer.from(svgStr), { density: 144 })
    .resize(540, 420, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(cardsDir, `${id}.png`))
  cardPngCount++
}

// 4. Rasterize procedural inlay SVG engravings (forepaw / spine) if any
let inlayPngCount = 0
for (const p of ascendedParts) {
  const dataUrl = partEngraving(p.id)
  if (!dataUrl || !dataUrl.startsWith('data:image/svg+xml')) continue
  const comma = dataUrl.indexOf(',')
  const svgStr = decodeURIComponent(dataUrl.slice(comma + 1))
  await sharp(Buffer.from(svgStr), { density: 192 })
    .resize(320, 320, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(inlaysDir, `${p.id}.png`))
  inlayPngCount++
}

console.log(
  `Exported Godot data to godot/data/, copied artwork to godot/assets/art/, rasterized ${cardPngCount} card SVGs & ${inlayPngCount} inlay SVGs.`,
)

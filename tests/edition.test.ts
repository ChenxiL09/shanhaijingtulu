import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, baseCardId, relics } from '../src/data'
import { arcanaArt } from '../src/ui/arcanaArt'
import { treasureIcon } from '../src/ui/treasureIcon'
import { weatherCount } from '../src/ui/Atmosphere'
test('所有符牌与篆印用自绘矢量，天气预算不越界', () => {
  for (const id in cards) assert.ok(arcanaArt(baseCardId(id))?.startsWith('data:image/svg+xml,'))
  const stamps = Object.keys(relics).map(treasureIcon)
  assert.ok(stamps.every((s) => s?.startsWith('data:image/svg+xml,')))
  assert.equal(new Set(stamps).size, stamps.length)
  assert.ok(weatherCount.every((n) => n <= 45))
})

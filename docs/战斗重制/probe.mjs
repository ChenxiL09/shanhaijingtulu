// From the repository root: node --import tsx docs/战斗重制/probe.mjs > .test/pacing.json
// Use --legacy on v1.3 for selector ablations. Isolated comparison, no modification to the app, the HTML or real saves.
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { createJourney } from '../../src/engine/journey.ts'
import { combatReducer, createBattle, startReel } from '../../src/engine/combatReducer.ts'

const input = resolve(process.env.GAME_FILE ?? 'builds/山海造化轮.html')
const trace = process.argv.includes('--trace')
const repetitions = Number(process.env.REPEAT ?? (trace ? 1 : 3))
assert(Number.isSafeInteger(repetitions) && repetitions > 0)
const journey = createJourney({ seed: 7431, autoBless: true })
journey.act = 3
journey.battle = createBattle({
  seed: 2026,
  campaign: true,
  enemyId: 'zhuyin',
  path: 'water',
  relics: ['xuanyuan', 'taiji', 'scroll', 'die'],
  reels: [
    startReel('head', ['tiger', 'face', 'deer']),
    startReel('body', ['sheep', 'dragon', 'horse']),
    startReel('tail', ['fish', 'claw', 'phoenix']),
    startReel('wing', ['wings', 'axe', 'swift']),
    startReel('aura', ['night', 'meteor', 'thunder']),
  ],
})
Object.assign(journey.battle, {
  phase: 'modify',
  hand: ['gather', 'nudge+', 'lock', 'pick', 'bind'],
  costs: [1, 1, 0, 2, 1],
  energy: 6,
  enemyHp: 40000,
  enemyMaxHp: 40000,
})
const spin = process.argv.includes('--spin')
const card = process.argv.includes('--card'),
  spirit = process.argv.includes('--spirit')
const scene = spin ? 'spin' : spirit ? 'spirit' : card ? 'card' : 'attack'
let action = { type: spin ? 'spin' : 'attack' }
if (spirit || card) {
  journey.act = 1
  journey.battle = createBattle({ seed: 143, enemyId: 'xingxing' })
  Object.assign(journey.battle, { enemyHp: 100, enemyMaxHp: 100 })
  journey.battle.intent.attack = 36
  for (const a of [{ type: 'spin' }, { type: 'lock', reel: 2 }, { type: 'spin' }])
    [journey.battle] = combatReducer(journey.battle, a)
  action = { type: 'card', index: 2, reel: 0, direction: spirit ? -1 : 1 }
}
const [after, events] = combatReducer(journey.battle, action)
if (spirit)
  assert.ok(events.some((e) => e.type === 'highlight' && e.items.some((i) => i.text?.includes('夫诸'))))
const desktop = process.argv.includes('--desktop')
const cases = desktop
  ? [['high', 1]]
  : !process.argv.includes('--legacy')
    ? trace
      ? [['full', 4]]
      : [
          ['full', 1],
          ['full', 4],
        ]
    : trace
      ? [
          ['full', 4],
          ['axis', 4],
        ]
      : [
          ['full', 1],
          ['full', 4],
          ['flat', 4],
          ['noImpact', 4],
          ['noCSSMotion', 4],
          ['simple', 4],
          ['axis', 4],
          ['axisNoImpact', 4],
        ]
const viewport = desktop ? { width: 1600, height: 900 } : { width: 844, height: 390 }
const deviceScaleFactor = desktop ? 1 : 2
const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' },
)
const round = (n) => Math.round(n * 10) / 10
const stats = (a) => {
  assert(a.length)
  const sorted = [...a].sort((a, b) => a - b)
  const at = (p) => round(sorted[Math.ceil(p * sorted.length) - 1])
  return {
    n: a.length,
    p50: at(0.5),
    p95: at(0.95),
    max: at(1),
    over50: a.filter((n) => n > 50).length,
    over34: a.filter((n) => n > 34).length,
  }
}

// Diagnostic mode is deliberately separate. Trace stacks change frame times.
async function startTrace(cdp) {
  const events = []
  cdp.on('Tracing.dataCollected', ({ value }) => events.push(...value))
  const complete = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve))
  await cdp.send('Tracing.start', {
    traceConfig: {
      includedCategories: [
        'devtools.timeline',
        'blink.user_timing',
        'disabled-by-default-devtools.timeline.stack',
        'disabled-by-default-devtools.timeline.invalidationTracking',
      ],
    },
    transferMode: 'ReportEvents',
  })
  return async () => {
    await cdp.send('Tracing.end')
    await complete
    const { pid, tid, ts } = events.find((e) => e.name === 'shanhai-press')
    const main = events.filter((e) => e.pid === pid && e.tid === tid && e.ts >= ts)
    const lines = readFileSync(input, 'utf8').split('\n')
    const updates = main.filter((e) => e.name === 'UpdateLayoutTree' && e.args.elementCount >= 100)
    const invalidations = main.filter(
      (e) =>
        e.name === 'StyleInvalidatorInvalidationTracking' &&
        e.args.data?.selectors?.some((s) => s.selector.includes(':has(.axis-state)')),
    )
    return {
      axisSelectorHits: invalidations.length,
      largeStyleUpdates: updates.map((e) => {
        const f = e.args.beginData?.stackTrace?.[0]
        // Only identify known geometry reads from this specific minified edition.
        const code = f ? lines[f.lineNumber - 1]?.slice(f.columnNumber - 8, f.columnNumber + 120) : ''
        const site = !f
          ? null
          : code?.includes('offsetLeft') && code.includes('offsetHeight')
            ? code.includes('offsetTop') && code.includes('offsetWidth/2-')
              ? 'Impact'
              : 'RelicLinks'
            : 'other'
        return { at: Math.round((e.ts - ts) / 1000), elements: e.args.elementCount, site }
      }),
    }
  }
}

async function sample([variant, rate]) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor,
    isMobile: !desktop,
    hasTouch: !desktop,
  })
  try {
    const p = await context.newPage()
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message))
    await p.addInitScript(
      ({ journey, variant }) => {
        localStorage.setItem('shanhai.tutorial', 'true')
        localStorage.setItem(
          'shanhai.settings',
          JSON.stringify({
            veteran: true,
            speed: 1,
            music: false,
            mute: true,
            motion: variant !== 'simple',
            quality: variant === 'high' ? 'high' : undefined,
          }),
        )
        localStorage.setItem('shanhai.active', JSON.stringify(journey.mode))
        localStorage.setItem('shanhai.v1.run', JSON.stringify(journey))
        // Impact.tsx returns before choreograph() and paint() when the main canvas has no context.
        if (variant === 'noImpact' || variant === 'axisNoImpact') {
          const get = HTMLCanvasElement.prototype.getContext
          HTMLCanvasElement.prototype.getContext = function (...args) {
            if (args[0] === '2d' && this.classList.contains('impact')) return null
            return get.apply(this, args)
          }
        }
      },
      { journey, variant },
    )
    await p.goto(pathToFileURL(input).href)
    if (variant.startsWith('axis'))
      await p.evaluate(() => {
        let changed = 0
        for (const sheet of document.styleSheets) {
          for (const rule of sheet.cssRules) {
            if (!rule.selectorText?.includes(':has(.axis-state)')) continue
            // No target dialog is open in this fixture. Only change selector matching.
            rule.selectorText = rule.selectorText.replace(':has(.axis-state)', '.has-axis-state')
            changed++
          }
        }
        if (changed !== 2) throw Error('Expected the two v1.3 axis-state selectors')
      })
    if (variant === 'flat')
      await p.addStyleTag({
        content: `
      .game::after { display:none!important }
      .game .arena, .game .arena * { filter:none!important; mix-blend-mode:normal!important }
    `,
      })
    if (variant === 'noCSSMotion')
      await p.addStyleTag({
        content: `
      .combat, .combat *, .combat *::before, .combat *::after { animation:none!important; transition:none!important }
    `,
      })
    if (desktop) await p.locator('.path-resume').click()
    else await p.locator('.path-resume').tap()
    await p.locator('.attack-btn:enabled').waitFor()
    await p.evaluate(() => document.fonts.ready)
    if (desktop)
      await p.locator('.fx-stage[data-quality=高][data-renderer=pixi]').waitFor({ state: 'attached' })
    if (spirit || card) {
      const grip = p.locator('.grip').nth(action.index)
      if (desktop) await grip.click()
      else await grip.tap()
      await p.locator('.nudge-col button').first().waitFor()
    }
    const cdp = await context.newCDPSession(p)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate })
    await p.waitForTimeout(1000)
    const finishTrace = trace && (await startTrace(cdp))
    // Start and stop in the page. No locator polling or screen captures during the attack.
    const data = await p.evaluate(async (scene) => {
      const spin = scene === 'spin',
        casting = scene === 'spirit' || scene === 'card'
      const root = document.querySelector('.combat')
      const button = casting
        ? root.querySelectorAll('.nudge-col button')[scene === 'spirit' ? 0 : 1]
        : root.querySelector(spin ? '.spin-btn' : '.attack-btn')
      const sizes = {}
      for (const selector of [
        '.spin-btn',
        '.attack-btn',
        '.reel',
        '.grip',
        '.check-hp small',
        '.quick-look',
      ]) {
        const r = document.querySelector(selector)?.getBoundingClientRect()
        if (r) sizes[selector] = [Math.round(r.width), Math.round(r.height)]
      }
      const nodes = root.querySelectorAll('*').length
      const animations = root.getAnimations({ subtree: true }).length
      const times = []
      const cues = []
      let started = false,
        done = false,
        at = 0,
        end = 0
      const observer = new MutationObserver(() => {
        if (root.classList.contains('animating')) {
          started = true
          const cue = (
            casting
              ? ['cast', 'seating', 'resonating']
              : spin
                ? ['spinning', 'seating']
                : ['resolving', 'striking', 'retaliation']
          ).find((key) => root.classList.contains(key))
          if (cue && cues.at(-1)?.[0] !== cue) cues.push([cue, Math.round(performance.now() - at)])
        } else if (started && !done) {
          done = true
          end = performance.now()
        }
      })
      observer.observe(root, { attributes: true, attributeFilter: ['class'] })
      await new Promise((resolve, reject) => {
        const limit = setTimeout(() => reject(Error('No combat completion')), 15000)
        function tick(t) {
          times.push(t)
          if (!at && t - times[0] >= 800) {
            at = performance.now()
            performance.mark('shanhai-press')
            button.click()
          }
          if (done && t >= end) {
            clearTimeout(limit)
            resolve()
          } else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      })
      observer.disconnect()
      const idle = [],
        action = []
      for (let i = 1; i < times.length; i++) {
        const gap = times[i] - times[i - 1]
        if (times[i] <= at) idle.push(gap)
        else action.push(gap)
      }
      return { idle, action, cues, sizes, nodes, animations, duration: Math.round(end - at) }
    }, scene)
    if (finishTrace) data.trace = await finishTrace()
    await p.waitForFunction(
      ([turn, spins, energy]) => {
        const b = JSON.parse(localStorage.getItem('shanhai.v1.run')).battle
        return b.turn === turn && b.spinsLeft === spins && b.energy === energy
      },
      [after.turn, after.spinsLeft, after.energy],
    )
    const result = await p.evaluate(() => JSON.parse(localStorage.getItem('shanhai.v1.run')).battle)
    for (const key of ['turn', 'hp', 'enemyHp', 'seed']) assert.equal(result[key], after[key], key)
    if (card || spirit) {
      for (const k of ['reels', 'energy', 'hand', 'costs'])
        assert.deepEqual(result[k], JSON.parse(JSON.stringify(after[k])), k)
      assert.ok(data.cues.some(([name]) => name === 'cast'))
    } else if (spin) {
      assert.deepEqual(result.reels, JSON.parse(JSON.stringify(after.reels)))
      assert.ok(data.cues.some(([name]) => name === 'spinning'))
    } else
      assert.deepEqual(
        data.cues.map(([name]) => name),
        ['resolving', 'striking', 'retaliation'],
      )
    assert.deepEqual(errors, [])
    return { variant, rate, ...data }
  } finally {
    await context.close()
  }
}
try {
  const runs = []
  for (let i = 0; i < repetitions; i++) {
    for (const option of i % 2 ? [...cases].reverse() : cases) {
      const run = await sample(option)
      runs.push(run)
      console.error(run.variant, run.rate, stats(run.action), run.cues, run.duration)
    }
  }
  const summary = cases.map(([variant, rate]) => {
    const group = runs.filter((r) => r.variant === variant && r.rate === rate)
    return {
      variant,
      rate,
      idle: stats(group.flatMap((r) => r.idle)),
      action: stats(group.flatMap((r) => r.action)),
      duration: group.map((r) => r.duration),
      first: group.map((r) => round(r.action[0])),
      last: group.map((r) => round(r.action.at(-1))),
      animations: group[0].animations,
    }
  })
  const { sizes, nodes } = runs[0]
  console.log(
    JSON.stringify(
      {
        action: scene,
        chrome: browser.version(),
        viewport,
        deviceScaleFactor,
        bytes: statSync(input).size,
        repetitions,
        sizes,
        nodes,
        summary,
        runs: runs.map(({ variant, rate, cues, duration, idle, action, trace }) => ({
          variant,
          rate,
          trace,
          cues,
          duration,
          idle: idle.map(round),
          action: action.map(round),
        })),
      },
      null,
      2,
    ),
  )
} finally {
  await browser.close()
}

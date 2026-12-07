const assert = require('assert')
const {
  estimateMaxHr, hrZones, hrZonesFromLthr, formatHrRange, formatHrPct,
} = require('../assets/js/calc.js')

let passed = 0, failed = 0
function test(name, fn) {
  try { fn(); passed++; process.stdout.write(`✓ ${name}\n`) }
  catch (e) { failed++; process.stdout.write(`✗ ${name}\n  ${e.message}\n`) }
}

test('estimateMaxHr: Tanaka formula, age 40 → 180', () => {
  assert.strictEqual(estimateMaxHr(40), 180)
})
test('estimateMaxHr rounds: age 25 → 191 (190.5 rounds up)', () => {
  assert.strictEqual(estimateMaxHr(25), 191)
})
test('hrZones returns five zones in order', () => {
  const zones = hrZones(185, 50)
  assert.strictEqual(zones.length, 5)
  assert.deepStrictEqual(zones.map(z => z.key), ['jog', 'zone2', 'tempo', 'threshold', 'vo2max'])
})
test('hrZones Karvonen: zone2 for 185/50 is 131–145 bpm', () => {
  const z2 = hrZones(185, 50).find(z => z.key === 'zone2')
  assert.strictEqual(z2.low, 131)
  assert.strictEqual(z2.high, 145)
  assert.deepStrictEqual(z2.pct, [60, 70])
})
test('hrZones with hrRest 0 equals percent-of-max', () => {
  const z2 = hrZones(185, 0).find(z => z.key === 'zone2')
  assert.strictEqual(z2.low, 111)
  assert.strictEqual(z2.high, 130)  // 185*0.7 = 129.5 → 130
})

// Joe Friel LTHR zones
test('hrZonesFromLthr returns five zones in order', () => {
  const zones = hrZonesFromLthr(170)
  assert.strictEqual(zones.length, 5)
  assert.deepStrictEqual(zones.map(z => z.key), ['jog', 'zone2', 'tempo', 'threshold', 'vo2max'])
})
test('hrZonesFromLthr(170) matches Joe Friel running bands', () => {
  const zones = hrZonesFromLthr(170)
  const byKey = Object.fromEntries(zones.map(z => [z.key, z]))
  assert.strictEqual(byKey.jog.low, null)
  assert.strictEqual(byKey.jog.high, 145)
  assert.deepStrictEqual(byKey.jog.pct, [null, 85])

  assert.strictEqual(byKey.zone2.low, 145)
  assert.strictEqual(byKey.zone2.high, 151)
  assert.deepStrictEqual(byKey.zone2.pct, [85, 89])

  assert.strictEqual(byKey.tempo.low, 153)
  assert.strictEqual(byKey.tempo.high, 160)
  assert.deepStrictEqual(byKey.tempo.pct, [90, 94])

  assert.strictEqual(byKey.threshold.low, 162)
  assert.strictEqual(byKey.threshold.high, 168)
  assert.deepStrictEqual(byKey.threshold.pct, [95, 99])

  assert.strictEqual(byKey.vo2max.low, 170)
  assert.strictEqual(byKey.vo2max.high, 180)
  assert.strictEqual(byKey.vo2max.openHigh, true)
  assert.deepStrictEqual(byKey.vo2max.pct, [100, 106])
})
test('hrZonesFromLthr returns empty array for invalid inputs', () => {
  assert.deepStrictEqual(hrZonesFromLthr(0), [])
  assert.deepStrictEqual(hrZonesFromLthr(-10), [])
  assert.deepStrictEqual(hrZonesFromLthr(NaN), [])
  assert.deepStrictEqual(hrZonesFromLthr(null), [])
})
test('formatHrRange formats closed, open-low, and open-high ranges', () => {
  assert.strictEqual(formatHrRange({ low: 131, high: 145 }), '131–145 bpm')
  assert.strictEqual(formatHrRange({ low: null, high: 145 }), '< 145 bpm')
  assert.strictEqual(formatHrRange({ low: 170, high: 180, openHigh: true }), '170–180+ bpm')
  assert.strictEqual(formatHrRange({ low: null, high: null }), '')
})
test('formatHrPct formats Karvonen and LTHR percentages', () => {
  assert.strictEqual(formatHrPct([60, 70], 'karvonen'), '60–70%')
  assert.strictEqual(formatHrPct([null, 85], 'lthr'), '< 85% LTHR')
  assert.strictEqual(formatHrPct([85, 89], 'lthr'), '85–89% LTHR')
  assert.strictEqual(formatHrPct([100, 106], 'lthr'), '100–106%+ LTHR')
})

process.stdout.write(`\n${passed} passed, ${failed} failed\n`)
if (failed > 0) process.exit(1)

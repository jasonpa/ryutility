// Shared running-math library. Loaded as a classic <script> in tool pages
// (top-level declarations are shared globals) and via require() in tests.

// === CONVERSION ===
function paceToSec(min, sec) {
  return min * 60 + sec
}

function secToPace(totalSec) {
  const s = Math.round(totalSec)
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${String(sec).padStart(2, '0')}`
}

function kmToMile(secPerKm) {
  return secPerKm * 1.60934
}

function lapSplit(secPerKm, distM) {
  const sec = secPerKm * (distM / 1000)
  return { display: secToPace(sec), totalSec: Math.round(sec) }
}

function toKmh(secPerKm) {
  return 3600 / secPerKm
}

function toMph(secPerKm) {
  return toKmh(secPerKm) / 1.60934
}

// === ZONE TABLES ===
const MULTIPLIERS = {
  threshold: {
    jog:       [1.25, 1.35],
    zone2:     [1.15, 1.25],
    tempo:     [1.05, 1.10],
    threshold: [1.00, 1.00],
    vo2max:    [0.90, 0.95],
  },
  tempo: {
    jog:       [1.20, 1.30],
    zone2:     [1.10, 1.20],
    tempo:     [1.00, 1.00],
    threshold: [0.95, 0.97],
    vo2max:    [0.88, 0.92],
  },
  '10k': {
    jog:       [1.30, 1.40],
    zone2:     [1.20, 1.30],
    tempo:     [1.08, 1.12],
    threshold: [1.03, 1.06],
    vo2max:    [1.00, 1.00],
  },
}

const HR_PCTS = {
  jog:       [0.50, 0.60],
  zone2:     [0.60, 0.70],
  tempo:     [0.75, 0.85],
  threshold: [0.83, 0.90],
  vo2max:    [0.90, 1.00],
}

// Joe Friel running LTHR zones (The Triathlete's Training Bible / TrainingPeaks)
// Zone 1 (<85%), Zone 2 (85–89%), Zone 3 (90–94%), Zone 4 (95–99%), Zone 5 (100–106%+)
const LTHR_PCTS = {
  jog:       [null, 0.85],
  zone2:     [0.85, 0.89],
  tempo:     [0.90, 0.94],
  threshold: [0.95, 0.99],
  vo2max:    [1.00, 1.06],
}

const ZONE_LABELS = {
  jog: 'Jog / Easy', zone2: 'Zone 2', tempo: 'Tempo',
  threshold: 'Threshold', vo2max: 'VO2max',
}

// === CALCULATION ===
function calcKarvonen(hrMax, hrRest, pctLow, pctHigh) {
  const hrr = hrMax - hrRest
  return {
    low:  Math.round(hrRest + hrr * pctLow),
    high: Math.round(hrRest + hrr * pctHigh),
  }
}

function calcLthrRange(lthr, pctLow, pctHigh) {
  return {
    low:  pctLow === null ? null : Math.round(lthr * pctLow),
    high: pctHigh === null ? null : Math.round(lthr * pctHigh),
  }
}

// === VDOT MATH (Daniels' Running Formula) ===
const DIST_KM = { '5k': 5.0, '10k': 10.0, half: 21.0975, full: 42.195 }

function calcVDOT(distM, timeSec) {
  const t = timeSec / 60
  const v = distM / t
  const vo2 = -4.60 + 0.182258 * v + 0.000104 * v * v
  const pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t)
  return vo2 / pct
}

function thresholdPaceFromVDOT(vdot) {
  const a = 0.000104
  const b = 0.182258
  const c = -(4.60 + 0.88 * vdot)
  const v = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a)
  return (1000 / v) * 60  // sec/km
}

function raceTimeToThresholdPace(distKey, totalSec) {
  const distKm = DIST_KM[distKey]
  if (!distKm) return null
  const vdot = calcVDOT(distKm * 1000, totalSec)
  if (vdot < 30 || vdot > 85) return null
  return thresholdPaceFromVDOT(vdot)
}

function timeFromVDOT(vdot, distKm) {
  const distM = distKm * 1000
  let lo = 60
  let hi = 43200
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (calcVDOT(distM, mid) > vdot) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

function vdotPredict(t1Sec, d1Km, d2Km) {
  if (t1Sec <= 0 || d1Km <= 0 || d2Km <= 0) return null
  if (Math.abs(d1Km - d2Km) < 1e-9) return t1Sec
  const vdot = calcVDOT(d1Km * 1000, t1Sec)
  if (!Number.isFinite(vdot) || vdot < 30 || vdot > 85) return null
  return timeFromVDOT(vdot, d2Km)
}

function assessVdotGap(currentVdot, targetVdot) {
  const delta = Math.round((targetVdot - currentVdot) * 10) / 10
  let level = 'maintain'
  if (delta > 4) level = 'stretch'
  else if (delta > 2) level = 'ambitious'
  else if (delta > 0) level = 'realistic'
  return { delta, level }
}

function formatDelta(currentZone, targetZone) {
  const delta = Math.round(currentZone.paceKmSec.hi - targetZone.paceKmSec.hi)
  if (Math.abs(delta) < 1) return ''
  const abs = Math.abs(delta)
  const arrow = delta > 0 ? '▲' : '▼'
  const word  = delta > 0 ? 'faster' : 'slower'
  return abs < 60 ? `${arrow} ${abs}s ${word}` : `${arrow} ${secToPace(abs)} ${word}`
}

function calcZones({ refPaceSec, refType, hrMax, hrRest, hrLthr, hrMethod = 'karvonen', lapDist }) {
  const mults = MULTIPLIERS[refType]
  const useLthr = hrMethod === 'lthr'
  return ['jog', 'zone2', 'tempo', 'threshold', 'vo2max'].map(key => {
    const [loMult, hiMult] = mults[key]
    // loMult is smaller → faster pace (fewer sec/km)
    const paceFastSec = refPaceSec * loMult
    const paceSlowSec = refPaceSec * hiMult
    let hr, hrPct
    if (useLthr) {
      const [lo, hi] = LTHR_PCTS[key]
      const validLthr = Number.isFinite(hrLthr) && hrLthr > 0
      const range = validLthr ? calcLthrRange(hrLthr, lo, hi) : { low: null, high: null }
      hr = { ...range, openHigh: validLthr && key === 'vo2max' }
      hrPct = [lo === null ? null : Math.round(lo * 100), hi === null ? null : Math.round(hi * 100)]
    } else {
      hr = calcKarvonen(hrMax, hrRest, HR_PCTS[key][0], HR_PCTS[key][1])
      hrPct = [Math.round(HR_PCTS[key][0] * 100), Math.round(HR_PCTS[key][1] * 100)]
    }
    return {
      key,
      label: ZONE_LABELS[key],
      paceKm: { lo: secToPace(paceFastSec), hi: secToPace(paceSlowSec) },
      paceKmSec: { lo: paceFastSec, hi: paceSlowSec },
      paceMi: { lo: secToPace(kmToMile(paceFastSec)), hi: secToPace(kmToMile(paceSlowSec)) },
      hr,
      hrPct,
      hrMethod: useLthr ? 'lthr' : 'karvonen',
      lap: {
        fast: lapSplit(paceFastSec, lapDist),
        slow: lapSplit(paceSlowSec, lapDist),
      },
      speedKmh: {
        lo: toKmh(paceSlowSec).toFixed(1),  // slower pace = lower speed
        hi: toKmh(paceFastSec).toFixed(1),
      },
      speedMph: {
        lo: toMph(paceSlowSec).toFixed(1),
        hi: toMph(paceFastSec).toFixed(1),
      },
    }
  })
}

// === PACE / TIME / DISTANCE SOLVER ===
function paceFromTimeDistance(timeSec, distKm) {
  return timeSec / distKm
}

function timeFromPaceDistance(paceSecPerKm, distKm) {
  return paceSecPerKm * distKm
}

function distanceFromTimePace(timeSec, paceSecPerKm) {
  return timeSec / paceSecPerKm
}

function secToHms(totalSec) {
  const s = Math.round(totalSec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    : `${m}:${String(sec).padStart(2, '0')}`
}

// === RACE PREDICTION (Riegel, 1981) ===
const RIEGEL_EXPONENT = 1.06

function riegelPredict(t1Sec, d1Km, d2Km) {
  return t1Sec * Math.pow(d2Km / d1Km, RIEGEL_EXPONENT)
}

// === HEART RATE ZONES ===
function estimateMaxHr(age) {
  return Math.round(208 - 0.7 * age)  // Tanaka et al., 2001
}

function hrZones(hrMax, hrRest) {
  return ['jog', 'zone2', 'tempo', 'threshold', 'vo2max'].map(key => {
    const [lo, hi] = HR_PCTS[key]
    const range = calcKarvonen(hrMax, hrRest, lo, hi)
    return {
      key,
      label: ZONE_LABELS[key],
      pct: [Math.round(lo * 100), Math.round(hi * 100)],
      low: range.low,
      high: range.high,
    }
  })
}

function hrZonesFromLthr(lthr) {
  if (!Number.isFinite(lthr) || lthr <= 0) return []
  return ['jog', 'zone2', 'tempo', 'threshold', 'vo2max'].map(key => {
    const [lo, hi] = LTHR_PCTS[key]
    const range = calcLthrRange(lthr, lo, hi)
    return {
      key,
      label: ZONE_LABELS[key],
      pct: [lo === null ? null : Math.round(lo * 100), hi === null ? null : Math.round(hi * 100)],
      low: range.low,
      high: range.high,
      openHigh: key === 'vo2max',
    }
  })
}

function formatHrRange(hr) {
  if (!hr) return ''
  if (hr.low === null && hr.high !== null) return `< ${hr.high} bpm`
  if (hr.low !== null && hr.high === null) return `${hr.low}+ bpm`
  if (hr.low === null && hr.high === null) return ''
  return `${hr.low}–${hr.high}${hr.openHigh ? '+' : ''} bpm`
}

function formatHrPct(pct, hrMethod) {
  if (!pct) return ''
  const [lo, hi] = pct
  const isLthr = hrMethod === 'lthr'
  const label = isLthr ? ' LTHR' : ''
  if (lo === null && hi !== null) return `< ${hi}%${label}`
  if (lo !== null && hi === null) return `${lo}%+${label}`
  if (lo === null && hi === null) return ''
  const plus = isLthr && hi >= 106 ? '+' : ''
  return `${lo}–${hi}%${plus}${label}`
}

// === SPLIT PLANNER ===
// strategyPct 0 = even splits; positive = negative split (start slower, finish
// faster), linearly graded by segment midpoint, normalized to the exact total.
function splitPlan(totalSec, distKm, splitKm, strategyPct) {
  const basePace = totalSec / distKm
  const d = (strategyPct || 0) / 100
  const segments = []
  for (let start = 0; start < distKm - 1e-9; start += splitKm) {
    const len = Math.min(splitKm, distKm - start)
    const mid = start + len / 2
    const factor = 1 + d * (1 - 2 * mid / distKm)
    segments.push({ len, sec: basePace * factor * len })
  }
  const rawTotal = segments.reduce((sum, seg) => sum + seg.sec, 0)
  const scale = totalSec / rawTotal
  let cum = 0
  let dist = 0
  return segments.map((seg, i) => {
    const splitSec = seg.sec * scale
    cum += splitSec
    dist += seg.len
    return { n: i + 1, dist: Math.round(dist * 1000) / 1000, splitSec, cumSec: cum }
  })
}

// === TREADMILL CONVERSION ===
function kmhToSecPerKm(kmh) {
  return 3600 / kmh
}

function mphToKmh(mph) {
  return mph * 1.60934
}

// Equivalent flat-ground speed with the same oxygen cost, from the ACSM
// running equation (VO2 = 3.5 + 0.2·v + 0.9·v·grade, v in m/min).
function equivalentFlatKmh(kmh, gradePct) {
  return kmh * (1 + 4.5 * gradePct / 100)
}

// === HEAT & HUMIDITY PACE ADJUSTMENT ===
// Magnus-Tetens dew point approximation (Alduchov & Eskridge, 1996 coefficients)
function calcDewPointC(tempC, humidityPct) {
  const rh = Math.max(0.1, Math.min(100, humidityPct))
  const a = 17.625
  const b = 243.04
  const gamma = Math.log(rh / 100) + (a * tempC) / (b + tempC)
  return (b * gamma) / (a - gamma)
}

// Empirical running slowdown (%) based on combined Temperature (°F) + Dew Point (°F)
function heatPaceAdjustmentPct(tempC, dewPointC) {
  const tempF = tempC * 9 / 5 + 32
  const dewPointF = dewPointC * 9 / 5 + 32
  const combinedF = tempF + dewPointF
  if (combinedF < 100) return 0
  if (combinedF < 110) return 0.5
  if (combinedF < 120) return 1.5
  if (combinedF < 130) return 3.0
  if (combinedF < 140) return 4.5
  if (combinedF < 150) return 6.5
  if (combinedF < 160) return 8.5
  return 10.5
}

function adjustPaceForHeat(paceSecPerKm, tempC, humidityPct) {
  const dewPointC = calcDewPointC(tempC, humidityPct)
  const combinedF = (tempC * 9 / 5 + 32) + (dewPointC * 9 / 5 + 32)
  const slowdownPct = heatPaceAdjustmentPct(tempC, dewPointC)
  const adjustedPaceKmSec = paceSecPerKm * (1 + slowdownPct / 100)
  const adjustedPaceMiSec = kmToMile(adjustedPaceKmSec)
  return { dewPointC, combinedF, slowdownPct, adjustedPaceKmSec, adjustedPaceMiSec }
}

// === NODE EXPORT (no-op in browser) ===
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    paceToSec, secToPace, kmToMile, lapSplit, toKmh, toMph,
    MULTIPLIERS, HR_PCTS, LTHR_PCTS, ZONE_LABELS, DIST_KM,
    calcKarvonen, calcLthrRange, calcVDOT, thresholdPaceFromVDOT, raceTimeToThresholdPace,
    timeFromVDOT, vdotPredict, assessVdotGap,
    formatDelta, calcZones,
    paceFromTimeDistance, timeFromPaceDistance, distanceFromTimePace, secToHms,
    riegelPredict, estimateMaxHr, hrZones, hrZonesFromLthr,
    formatHrRange, formatHrPct, splitPlan,
    kmhToSecPerKm, mphToKmh, equivalentFlatKmh,
    calcDewPointC, heatPaceAdjustmentPct, adjustPaceForHeat,
  }
}

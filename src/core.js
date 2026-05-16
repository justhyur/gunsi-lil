// Lil Calendar core — factory function that takes pre-computed data and
// returns the public API. Two entry points (index.lite.js / index.full.js)
// inject different `solarEvents` payloads.

export function createLil({
  solarEvents,
  utus,
  enlils,
  lilPhases,
  solarLongitudes,
}) {
  // ─── Solar longitudes lookup ────────────────────────────────────────────
  const LON_ORIGIN = new Date(solarLongitudes.origin + 'T12:00:00Z')
  const LON_LONS   = solarLongitudes.longitudes

  // ─── Data range ─────────────────────────────────────────────────────────
  const LIL_MIN = solarEvents[0].year
  const LIL_MAX = solarEvents[solarEvents.length - 1].year

  // ─── Lil ↔ Gregorian ────────────────────────────────────────────────────
  // Lil 0 = start of Gur phase (8184 BC). Gregorian = Lil − 8184.
  const LIL_EPOCH   = 1817
  const GREG_OFFSET = LIL_EPOCH - 1 - 10000 // = −8184

  // ─── Lil phase boundaries (from lil_phases.json) ────────────────────────
  const LIL_C1_SHAR         = lilPhases.phases[1].from
  const LIL_C1_BUR          = lilPhases.phases[2].from
  const LIL_C1_SHED         = lilPhases.phases[3].from
  const LIL_MODEL_PERIOD    = lilPhases.period
  const LIL_C1_SHAR_SILENCE = lilPhases.phases[1].subphases[1].from
  const LIL_C1_BUR_SILENCE  = lilPhases.phases[2].subphases[1].from

  function getLilPhase(lilYear) {
    const cycleYear = lilYear < 0
      ? lilYear
      : lilYear < LIL_C1_SHED ? lilYear : (lilYear % LIL_MODEL_PERIOD)

    let phase, subphase
    if      (cycleYear < 0)                    { phase = 'shed'; subphase = null }
    else if (cycleYear < LIL_C1_SHAR)          { phase = 'gur';  subphase = null }
    else if (cycleYear < LIL_C1_SHAR_SILENCE)  { phase = 'shar'; subphase = 'mixing' }
    else if (cycleYear < LIL_C1_BUR)           { phase = 'shar'; subphase = 'silence' }
    else if (cycleYear < LIL_C1_BUR_SILENCE)   { phase = 'bur';  subphase = 'active' }
    else if (cycleYear < LIL_C1_SHED)          { phase = 'bur';  subphase = 'silence' }
    else                                        { phase = 'shed'; subphase = null }

    const elapsed = ((lilYear % LIL_MODEL_PERIOD) + LIL_MODEL_PERIOD) % LIL_MODEL_PERIOD
    const deg     = Math.round(elapsed / LIL_MODEL_PERIOD * 360)
    return { phase, subphase, deg }
  }

  function heToLil(he)  { return he - LIL_EPOCH + 1 }
  function lilToHe(lil) { return lil + LIL_EPOCH - 1 }

  // ─── Date helpers ───────────────────────────────────────────────────────
  function makeUTCDate(year, month, day) {
    const d = new Date(0)
    d.setUTCFullYear(year, month, day)
    return d
  }

  function daysBetween(a, b) {
    return Math.round((b - a) / 86400000)
  }

  function toISODate(dt) {
    const y = dt.getUTCFullYear()
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
    const d = String(dt.getUTCDate()).padStart(2, '0')
    if (y < 0) return `-${String(Math.abs(y)).padStart(6, '0')}-${m}-${d}`
    return `${String(y).padStart(4, '0')}-${m}-${d}`
  }

  function day1FromThreshold(thresholdISO) {
    const dt = new Date(thresholdISO)
    const utcHour = dt.getUTCHours() + dt.getUTCMinutes() / 60 + dt.getUTCSeconds() / 3600
    if (utcHour < 12) {
      return makeUTCDate(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate())
    }
    return makeUTCDate(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate() + 1)
  }

  // ─── Pre-processing ─────────────────────────────────────────────────────
  const solarEventsMap = new Map()
  const day1Map = new Map()

  for (const entry of solarEvents) {
    solarEventsMap.set(entry.year, entry)
    if (entry.threshold) day1Map.set(entry.year, day1FromThreshold(entry.threshold))
  }

  const leapYears = solarEvents.filter(e => e.leap && e.year >= 0).map(e => e.year)

  const leapCumul = new Array(LIL_MAX - LIL_MIN + 1).fill(0)
  let lc = 0
  for (const entry of solarEvents) {
    leapCumul[entry.year - LIL_MIN] = lc
    if (entry.leap && entry.year >= 0) lc++
  }
  const totalLeaps = lc

  function leapsBefore(year) {
    if (year <= LIL_MIN) return 0
    if (year > LIL_MAX) return totalLeaps
    return leapCumul[year - LIL_MIN]
  }

  function leapsInRange(from, to) {
    return leapsBefore(to + 1) - leapsBefore(from)
  }

  const DATA_LIMITS = {
    utuCount:   utus.length,
    enlilCount: enlils.length,
    leapCount:  leapYears.length,
    lilMin:     LIL_MIN,
    lilMax:     LIL_MAX,
  }

  // ─── Core conversion logic ──────────────────────────────────────────────
  function gregorianToPsc(dateInput) {
    const input = new Date(dateInput)
    if (isNaN(input)) throw new Error(`Invalid date: ${dateInput}`)

    const inputDate = makeUTCDate(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate())

    let lilCandidate = input.getUTCFullYear() - GREG_OFFSET
    let entry = solarEventsMap.get(lilCandidate)

    if (!entry || !entry.threshold) throw new Error(`No solar event data for Lil year ${lilCandidate}`)

    let day1 = day1Map.get(lilCandidate)

    if (inputDate < day1) {
      lilCandidate -= 1
      entry = solarEventsMap.get(lilCandidate)
      if (!entry || !entry.threshold) throw new Error(`No solar event data for Lil year ${lilCandidate}`)
      day1 = day1Map.get(lilCandidate)
    }

    const elapsed = daysBetween(day1, inputDate)

    if (elapsed < 364) {
      return { year: lilCandidate, month: Math.floor(elapsed / 28) + 1, day: (elapsed % 28) + 1 }
    }
    if (elapsed === 364) {
      return entry.leap ? { year: lilCandidate, day: 'DR' } : { year: lilCandidate, day: 'PH' }
    }
    if (elapsed === 365 && entry.leap) {
      return { year: lilCandidate, day: 'PH' }
    }
    throw new Error(`Date ${dateInput} falls outside expected PSC year bounds`)
  }

  function pscToGregorian(pscString) {
    const match = pscString.match(/^PSC(-\d{1,5}|\d{5})(\d{2})(\d{2})$|^PSC(-\d{1,5}|\d{5})(PH|DR)$/)
    if (!match) throw new Error(`Invalid PSC date string: ${pscString}`)

    let lilYear, month, day, special

    if (match[5]) {
      lilYear = parseInt(match[4], 10)
      special = match[5]
    } else {
      lilYear = parseInt(match[1], 10)
      month   = parseInt(match[2], 10)
      day     = parseInt(match[3], 10)
    }

    const entry = solarEventsMap.get(lilYear)
    if (!entry || !entry.threshold) throw new Error(`No solar event data for Lil year ${lilYear}`)

    const day1 = new Date(day1Map.get(lilYear).getTime())

    if (special) {
      if (special === 'DR') {
        if (!entry.leap) throw new Error(`Lil year ${lilYear} is not a leap year — no Day of the Dragon`)
        day1.setUTCDate(day1.getUTCDate() + 364)
      } else {
        day1.setUTCDate(day1.getUTCDate() + (entry.leap ? 365 : 364))
      }
      return toISODate(day1)
    }

    if (month < 1 || month > 13) throw new Error(`Invalid PSC month: ${month}`)
    if (day < 1 || day > 28) throw new Error(`Invalid PSC day: ${day}`)

    day1.setUTCDate(day1.getUTCDate() + (month - 1) * 28 + (day - 1))
    return toISODate(day1)
  }

  function pscObjectToString({ year, month, day }) {
    const y = year >= 0
      ? String(year).padStart(5, '0')
      : '-' + String(Math.abs(year)).padStart(5, '0')
    if (day === 'PH' || day === 'DR') return `PSC${y}${day}`
    return `PSC${y}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`
  }

  function getYearChain(lilFrom, lilTo) {
    const result = {}
    for (let k = lilFrom; k <= lilTo; k++) {
      const entry = solarEventsMap.get(k)
      if (!entry || !entry.threshold) throw new Error(`No solar event data for Lil year ${k}`)
      result[k] = {
        day1:      toISODate(day1Map.get(k)),
        leap:      entry.leap ?? false,
        threshold: entry.threshold ?? null,
        opening:   entry.opening   ?? null,
        midpoint:  entry.midpoint  ?? null,
        closing:   entry.closing   ?? null,
      }
    }
    return result
  }

  function dragonDateOf(lil) {
    const d = day1Map.get(lil)
    if (!d) return null
    const copy = new Date(d.getTime())
    copy.setUTCDate(copy.getUTCDate() + 364)
    return toISODate(copy)
  }

  function getMushussuChain(fromIndex, toIndex, currentDateStr) {
    let currentLilYear = null
    if (currentDateStr) {
      try { currentLilYear = gregorianToPsc(currentDateStr).year } catch {}
    }

    const result = {}
    for (let i = fromIndex; i <= toIndex; i++) {
      if (i < 0 || i >= leapYears.length) continue
      const openingLeap  = leapYears[i]
      const closingLeap  = i + 1 < leapYears.length ? leapYears[i + 1] : null
      const from         = openingLeap + 1
      const to           = closingLeap ?? LIL_MAX
      const length       = to - from + 1
      const nextDragonDate = closingLeap != null ? dragonDateOf(closingLeap) : null

      let daysToNextDragon = null
      if (currentDateStr && nextDragonDate) {
        daysToNextDragon = Math.round((new Date(nextDragonDate) - new Date(currentDateStr)) / 86400000)
      }

      let elapsed = null
      if (currentLilYear !== null && currentLilYear >= from && currentLilYear <= to) {
        elapsed = currentLilYear - from
      }

      const utu = utus.findLast(u => u.from < from) ?? utus[0]
      const isUtoClosure = closingLeap === utu.to

      result[i] = {
        index: i, from, to, length, elapsed,
        nextDragonDate, daysToNextDragon, isUtoClosure,
        openingYear:    openingLeap,
        startGregorian: dragonDateOf(openingLeap),
      }
    }
    return result
  }

  function getSolarEvents(lilYear) {
    const entry = solarEventsMap.get(lilYear)
    if (!entry) throw new Error(`No solar event data for Lil year ${lilYear}`)
    return {
      threshold: entry.threshold,
      opening:   entry.opening,
      midpoint:  entry.midpoint,
      closing:   entry.closing,
    }
  }

  function getCycleInfo(lilYear, currentDateStr) {
    const entry = solarEventsMap.get(lilYear)
    if (!entry) throw new Error(`No solar event data for Lil year ${lilYear}`)

    const day1 = day1Map.get(lilYear)
    const totalDays = entry.leap ? 366 : 365

    let daysElapsed = null
    let daysRemaining = null
    if (currentDateStr) {
      const c = new Date(currentDateStr)
      const current = makeUTCDate(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate())
      daysElapsed   = daysBetween(day1, current)
      daysRemaining = totalDays - daysElapsed
    }

    const phoenixDateObj = new Date(day1.getTime())
    phoenixDateObj.setUTCDate(phoenixDateObj.getUTCDate() + (entry.leap ? 365 : 364))
    const phoenixDate = toISODate(phoenixDateObj)

    let musFrom = lilYear
    while (musFrom > 0 && !solarEventsMap.get(musFrom - 1)?.leap) musFrom--
    if (musFrom > 0 && solarEventsMap.get(musFrom - 1)?.leap) musFrom--

    let musTo = lilYear + 1
    while (musTo <= LIL_MAX && !solarEventsMap.get(musTo - 1)?.leap) musTo++

    const nextDragonDate = dragonDateOf(musTo - 1)

    let daysToNextDragon = null
    if (currentDateStr && nextDragonDate) {
      const c = new Date(currentDateStr)
      const nd = new Date(nextDragonDate)
      daysToNextDragon = Math.round((nd - c) / 86400000)
    }

    const utu = utus.findLast(u => u.from < lilYear) ?? utus[0]
    const enlil = enlils.findLast(e => e.from <= utu.from) ?? enlils[0]

    const utuDragonDate = utu.to !== null ? dragonDateOf(utu.to) : null
    let daysToUtuDragon = null
    if (currentDateStr && utuDragonDate) {
      const c = new Date(currentDateStr)
      const ud = new Date(utuDragonDate)
      daysToUtuDragon = Math.round((ud - c) / 86400000)
    }

    const musFirstYear = musFrom + 1
    const musLastYear  = musTo - 1
    const musLength    = musLastYear - musFirstYear + 1
    const musElapsed   = lilYear - musFirstYear

    const utuFirstYear = utu.from + 1
    const utuLength    = utu.to ? utu.to - utu.from : null
    const utuElapsed   = lilYear - utuFirstYear

    const musGlobalIndex      = leapsBefore(musFrom + 1) - 1
    const firstMusIndexInUtu  = leapsBefore(utu.from + 1) - 1
    const utuMushussuIndex    = musGlobalIndex - firstMusIndexInUtu + 1
    const utuMushussuCount    = utu.to != null ? leapsInRange(utu.from + 1, utu.to) : null

    const equinoxHour = utu.thresholdAt
      ? utu.thresholdAt.slice(utu.thresholdAt.indexOf('T') + 1, utu.thresholdAt.indexOf('T') + 6) + ' UTC'
      : null

    const nextEntry = solarEventsMap.get(lilYear + 1)

    const utuMushussus = []
    {
      let s = utu.from + 1
      for (let y = utu.from + 1; utu.to !== null && y <= utu.to; y++) {
        if (solarEventsMap.get(y)?.leap) {
          utuMushussus.push({ from: s, to: y })
          s = y + 1
        }
      }
    }

    return {
      bennu: {
        year: lilYear, leap: entry.leap, day1: toISODate(day1),
        totalDays, daysElapsed, daysRemaining, phoenixDate,
        threshold:     entry.threshold ?? null,
        opening:       entry.opening ?? null,
        midpoint:      entry.midpoint ?? null,
        closing:       entry.closing ?? null,
        nextThreshold: nextEntry?.threshold ?? null,
      },
      mushussu: {
        index: musGlobalIndex,
        from:  musFirstYear, to: musLastYear,
        length: musLength, elapsed: musElapsed,
        nextDragonDate, daysToNextDragon,
        isUtoClosure: musLastYear === utu.to,
        openingYear: musFrom,
        startGregorian: dragonDateOf(musFrom),
      },
      utu: {
        index: utu.index, from: utu.from, to: utu.to,
        length: utuLength, elapsed: utuElapsed,
        openingDragonDay: utu.dragonDay,
        utuDragonDate, daysToUtuDragon, equinoxHour,
        startGregorian: dragonDateOf(utu.from),
        mushussuIndex: utuMushussuIndex,
        mushussuCount: utuMushussuCount,
        openingThreshold:  solarEventsMap.get(utu.from + 1)?.threshold ?? null,
        closingThreshold:  utu.to !== null ? (solarEventsMap.get(utu.to + 1)?.threshold ?? null) : null,
        mushussus: utuMushussus,
      },
      enlil: {
        index:    enlil.index, from: enlil.from, to: enlil.to,
        utuCount: enlil.utuCount, utuFrom: enlil.utuFrom, utuTo: enlil.utuTo,
        lilPhase: getLilPhase(enlil.from),
        utus:     utus
          .filter(u => u.index >= enlil.utuFrom && u.index <= enlil.utuTo)
          .map(u => ({
            index: u.index, from: u.from, to: u.to,
            length: u.to !== null ? u.to - u.from : null,
            dragonDay: u.dragonDay,
            startGregorian:  dragonDateOf(u.from),
            closingGregorian: u.to !== null ? dragonDateOf(u.to) : null,
          })),
      },
    }
  }

  function getUtuChain(fromIndex, toIndex, currentDateStr) {
    const result = {}
    for (let i = fromIndex; i <= toIndex; i++) {
      const utu = utus[i]
      if (!utu) continue

      const utuLength   = utu.to ? utu.to - utu.from : null
      const utuDragonDate = utu.to !== null ? dragonDateOf(utu.to) : null

      let daysToUtuDragon = null
      if (currentDateStr && utuDragonDate) {
        daysToUtuDragon = Math.round((new Date(utuDragonDate) - new Date(currentDateStr)) / 86400000)
      }

      let elapsed = null
      let mushussuIndex = null
      if (currentDateStr) {
        try {
          const curYear = gregorianToPsc(currentDateStr).year
          if (curYear > utu.from && (utu.to === null || curYear <= utu.to)) {
            elapsed = curYear - (utu.from + 1)
            let musFrom = curYear
            while (musFrom > 0 && !solarEventsMap.get(musFrom - 1)?.leap) musFrom--
            if (musFrom > 0 && solarEventsMap.get(musFrom - 1)?.leap) musFrom--
            const musGlobalIdx    = leapsBefore(musFrom + 1) - 1
            const firstMusInUtu   = leapsBefore(utu.from + 1) - 1
            mushussuIndex = musGlobalIdx - firstMusInUtu + 1
          }
        } catch {}
      }

      const equinoxHour = utu.thresholdAt
        ? utu.thresholdAt.slice(utu.thresholdAt.indexOf('T') + 1, utu.thresholdAt.indexOf('T') + 6) + ' UTC'
        : null

      const enlil = enlils.findLast(e => e.from <= utu.from) ?? enlils[0]
      const utuMushussuCount   = utu.to != null ? leapsInRange(utu.from + 1, utu.to) : null

      const utuMushussus = []
      if (utu.to !== null) {
        let s = utu.from + 1
        for (let y = utu.from + 1; y <= utu.to; y++) {
          if (solarEventsMap.get(y)?.leap) { utuMushussus.push({ from: s, to: y }); s = y + 1 }
        }
      }

      result[i] = {
        index: utu.index, from: utu.from, to: utu.to,
        length: utuLength, elapsed,
        openingDragonDay: utu.dragonDay,
        utuDragonDate, daysToUtuDragon, equinoxHour,
        startGregorian:   dragonDateOf(utu.from),
        mushussuCount:    utuMushussuCount,
        mushussuIndex,
        openingThreshold: solarEventsMap.get(utu.from + 1)?.threshold ?? null,
        closingThreshold: utu.to !== null ? (solarEventsMap.get(utu.to + 1)?.threshold ?? null) : null,
        mushussus: utuMushussus,
        enlil: {
          index:    enlil.index, from: enlil.from, to: enlil.to,
          utuCount: enlil.utuCount, utuFrom: enlil.utuFrom, utuTo: enlil.utuTo,
        },
      }
    }
    return result
  }

  function getEnlilChainLight(fromIndex, toIndex) {
    const result = {}
    for (let i = fromIndex; i <= toIndex; i++) {
      const enlil = enlils[i]
      if (!enlil) continue
      result[i] = {
        from: enlil.from, to: enlil.to, utuCount: enlil.utuCount,
        utus: utus.filter(u => u.index >= enlil.utuFrom && u.index <= enlil.utuTo).map(u => u.index),
      }
    }
    return result
  }

  function getEnlilChain(fromIndex, toIndex) {
    const result = {}
    for (let i = fromIndex; i <= toIndex; i++) {
      const enlil = enlils[i]
      if (!enlil) continue
      const enlilUtus = utus
        .filter(u => u.index >= enlil.utuFrom && u.index <= enlil.utuTo)
        .map(u => ({
          index: u.index, from: u.from, to: u.to,
          length: u.to !== null ? u.to - u.from : null,
          dragonDay: u.dragonDay,
          startGregorian:  dragonDateOf(u.from),
          closingGregorian: u.to !== null ? dragonDateOf(u.to) : null,
        }))
      result[i] = {
        index: enlil.index, from: enlil.from, to: enlil.to,
        utuCount: enlil.utuCount, utuFrom: enlil.utuFrom, utuTo: enlil.utuTo,
        lilPhase: getLilPhase(enlil.from),
        utus: enlilUtus,
      }
    }
    return result
  }

  function getEnlilData(lilYear) {
    const utu   = utus.findLast(u => u.from < lilYear) ?? utus[0]
    const enlil = enlils.findLast(e => e.from <= utu.from) ?? enlils[0]
    const enlilUtus = utus
      .filter(u => u.index >= enlil.utuFrom && u.index <= enlil.utuTo)
      .map(u => ({
        index: u.index, from: u.from, to: u.to,
        length: u.to !== null ? u.to - u.from : null,
        dragonDay: u.dragonDay,
        startGregorian:   dragonDateOf(u.from),
        closingGregorian: u.to !== null ? dragonDateOf(u.to) : null,
      }))
    return {
      index: enlil.index, from: enlil.from, to: enlil.to,
      utuCount: enlil.utuCount, utuFrom: enlil.utuFrom, utuTo: enlil.utuTo,
      lilPhase: getLilPhase(enlil.from),
      utus: enlilUtus,
    }
  }

  function getSolarLongitude(dateStr) {
    const d = new Date(dateStr + 'T12:00:00Z')
    const idx = Math.round((d - LON_ORIGIN) / 86400000)
    if (idx < 0 || idx >= LON_LONS.length) return null
    return LON_LONS[idx]
  }

  function getSolarLongitudeAtTime(dateStr, birthTimeStr, utcOffsetMin) {
    const [h, m] = birthTimeStr.split(':').map(Number)
    const utcMin = h * 60 + m - utcOffsetMin

    const noonIdx = Math.round((new Date(dateStr + 'T12:00:00Z') - LON_ORIGIN) / 86400000)

    let idx0, idx1, frac
    if (utcMin < 720) {
      idx0 = noonIdx - 1; idx1 = noonIdx
      frac = (utcMin + 720) / 1440
    } else {
      idx0 = noonIdx; idx1 = noonIdx + 1
      frac = (utcMin - 720) / 1440
    }

    if (idx0 < 0 || idx1 >= LON_LONS.length) return null

    const lon0 = LON_LONS[idx0]
    const lon1 = LON_LONS[idx1]
    let diff = lon1 - lon0
    if (diff > 180) diff -= 360
    if (diff < -180) diff += 360
    return ((lon0 + frac * diff) + 360) % 360
  }

  function interpolateSolarReturnDatetime(bestIdx, targetLon) {
    for (const [i0, i1] of [[bestIdx, bestIdx + 1], [bestIdx - 1, bestIdx]]) {
      if (i0 < 0 || i1 >= LON_LONS.length) continue
      const lon0 = LON_LONS[i0]
      const lon1 = LON_LONS[i1]
      let span = lon1 - lon0
      if (span > 180) span -= 360
      if (span < -180) span += 360
      let delta = targetLon - lon0
      if (delta > 180) delta -= 360
      if (delta < -180) delta += 360
      const frac = delta / span
      if (frac >= 0 && frac <= 1) {
        return new Date(LON_ORIGIN.getTime() + i0 * 86400000 + frac * 86400000)
      }
    }
    return new Date(LON_ORIGIN.getTime() + bestIdx * 86400000)
  }

  function getSolarReturn(birthLon, year) {
    const start = new Date(`${year - 1}-12-31T12:00:00Z`)
    const end   = new Date(`${year + 1}-01-01T12:00:00Z`)
    const startIdx = Math.round((start - LON_ORIGIN) / 86400000)
    const endIdx   = Math.round((end   - LON_ORIGIN) / 86400000)

    let bestIdx  = -1
    let bestDiff = Infinity

    for (let i = Math.max(0, startIdx); i <= Math.min(LON_LONS.length - 1, endIdx); i++) {
      let diff = Math.abs(LON_LONS[i] - birthLon)
      if (diff > 180) diff = 360 - diff
      if (diff < bestDiff) { bestDiff = diff; bestIdx = i }
    }

    if (bestIdx === -1) return null

    const exactDatetime = interpolateSolarReturnDatetime(bestIdx, birthLon)
    return { datetime: exactDatetime.toISOString(), longitude: birthLon }
  }

  function getSolarData(birthDateStr, birthTimeStr, utcOffsetMin, nowStr) {
    const birthLongitude = (birthTimeStr != null && utcOffsetMin != null)
      ? getSolarLongitudeAtTime(birthDateStr, birthTimeStr, utcOffsetMin)
      : getSolarLongitude(birthDateStr)
    if (birthLongitude === null) return null

    const now = nowStr ? new Date(nowStr) : new Date()
    const thisYear = now.getUTCFullYear()

    const nowDateStr = now.toISOString().slice(0, 10)
    const nowH = String(now.getUTCHours()).padStart(2, '0')
    const nowM = String(now.getUTCMinutes()).padStart(2, '0')
    const todayLongitude = getSolarLongitudeAtTime(nowDateStr, `${nowH}:${nowM}`, 0)
      ?? getSolarLongitude(nowDateStr)

    const thisYearReturn = getSolarReturn(birthLongitude, thisYear) ?? null
    let nextReturn = thisYearReturn
    if (nextReturn) {
      if (new Date(nextReturn.datetime) < now) nextReturn = getSolarReturn(birthLongitude, thisYear + 1)
    }

    if (nextReturn) {
      const localMs = new Date(nextReturn.datetime).getTime() + (utcOffsetMin ?? 0) * 60000
      const localDate = new Date(localMs).toISOString().slice(0, 10)
      nextReturn.psc = gregorianToPsc(localDate)
    }

    if (thisYearReturn && thisYearReturn !== nextReturn) {
      const localMs = new Date(thisYearReturn.datetime).getTime() + (utcOffsetMin ?? 0) * 60000
      const localDate = new Date(localMs).toISOString().slice(0, 10)
      thisYearReturn.psc = gregorianToPsc(localDate)
    }

    const birthPsc = gregorianToPsc(birthDateStr)
    const todayPsc = gregorianToPsc(nowDateStr)
    const birthLilYear = birthPsc.year
    const todayLilYear = todayPsc.year

    const birthDayOfYear = (birthPsc.day === 'PH' || birthPsc.day === 'DR')
      ? Infinity
      : (birthPsc.month - 1) * 28 + birthPsc.day
    const todayDayOfYear = (todayPsc.day === 'PH' || todayPsc.day === 'DR')
      ? Infinity
      : (todayPsc.month - 1) * 28 + todayPsc.day
    const birthdayPassedThisYear = todayDayOfYear >= birthDayOfYear

    const phoenixDaysSeen = todayLilYear - birthLilYear - (birthdayPassedThisYear ? 0 : 1)
    const dragonDaysSeen = todayLilYear > birthLilYear ? leapsInRange(birthLilYear, todayLilYear - 1) : 0
    const utusSeen = Math.max(0, getCycleInfo(todayLilYear, nowDateStr).utu.index - getCycleInfo(birthLilYear, birthDateStr).utu.index - 1)

    return { birthLongitude, todayLongitude, nextReturn, thisYearReturn, phoenixDaysSeen, dragonDaysSeen, utusSeen }
  }

  return {
    DATA_LIMITS,
    LIL_PHASES: lilPhases,
    heToLil, lilToHe,
    gregorianToPsc, pscToGregorian, pscObjectToString,
    getYearChain, getMushussuChain, getSolarEvents,
    getCycleInfo, getUtuChain, getEnlilChainLight, getEnlilChain, getEnlilData,
    getSolarLongitude, getSolarLongitudeAtTime, getSolarReturn, getSolarData,
  }
}

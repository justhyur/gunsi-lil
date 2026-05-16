// Parity test: compare package output vs the original gunsi-core/psc module
// across N random dates within the lite window.

import * as pkgLite from '../src/index.lite.js'
import * as pkgFull from '../src/index.full.js'
import * as legacy  from '../../gunsi-core/psc/index.js'

const N = 500
const rng = (() => {
  let s = 42
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
})()

// Window matches the default build-lite window: ±500 yr around current year.
const currentYear = new Date().getUTCFullYear()
const fromYear = currentYear - 500
const toYear   = currentYear + 500

function randomDate() {
  const y = Math.floor(fromYear + rng() * (toYear - fromYear))
  const m = 1 + Math.floor(rng() * 12)
  const d = 1 + Math.floor(rng() * 28)
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const failures = { lite: [], full: [] }
const checks   = ['gregorianToPsc', 'getCycleInfo']

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b)
}

for (let i = 0; i < N; i++) {
  const date = randomDate()
  for (const fn of checks) {
    let legacyOut, liteOut, fullOut
    try { legacyOut = JSON.parse(JSON.stringify(legacy[fn](date, date))) } catch (e) { legacyOut = { __error: e.message } }
    try { liteOut   = JSON.parse(JSON.stringify(pkgLite[fn](date, date))) } catch (e) { liteOut   = { __error: e.message } }
    try { fullOut   = JSON.parse(JSON.stringify(pkgFull[fn](date, date))) } catch (e) { fullOut   = { __error: e.message } }

    if (!deepEqual(legacyOut, liteOut)) failures.lite.push({ date, fn, legacy: legacyOut, pkg: liteOut })
    if (!deepEqual(legacyOut, fullOut)) failures.full.push({ date, fn, legacy: legacyOut, pkg: fullOut })
  }
}

const checksRun = N * checks.length
console.log(`\nParity test over ${N} random dates (${fromYear} → ${toYear})`)
console.log(`  Checks per build: ${checksRun}`)
console.log(`  Lite failures:    ${failures.lite.length}`)
console.log(`  Full failures:    ${failures.full.length}`)

if (failures.lite.length) {
  console.log(`\nFirst 3 lite failures:`)
  console.log(JSON.stringify(failures.lite.slice(0, 3), null, 2))
}
if (failures.full.length) {
  console.log(`\nFirst 3 full failures:`)
  console.log(JSON.stringify(failures.full.slice(0, 3), null, 2))
}

if (failures.lite.length || failures.full.length) process.exit(1)
console.log(`\n✓ Parity OK — package output matches legacy gunsi-core/psc byte-for-byte.`)

// Generates src/data/solar_events.lite.json by filtering the full file
// to ±500 years around the current Gregorian year.
//
// Lil year = Gregorian + 8184. Default window: 1526 → 2526 CE → Lil 9710 → 10710.
// Override with env vars FROM_GREG / TO_GREG.

import { readFileSync, writeFileSync, statSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DATA_DIR  = join(__dirname, '..', 'src', 'data')

const now = new Date()
const currentYear = now.getUTCFullYear()
const fromGreg = Number(process.env.FROM_GREG ?? currentYear - 500)
const toGreg   = Number(process.env.TO_GREG   ?? currentYear + 500)

const GREG_OFFSET = -8184
const fromLil = fromGreg - GREG_OFFSET
const toLil   = toGreg   - GREG_OFFSET

const full = JSON.parse(readFileSync(join(DATA_DIR, 'solar_events.json'), 'utf8'))
const lite = full.filter(e => e.year >= fromLil && e.year <= toLil)

const outPath = join(DATA_DIR, 'solar_events.lite.json')
writeFileSync(outPath, JSON.stringify(lite))

const fullSize = statSync(join(DATA_DIR, 'solar_events.json')).size
const liteSize = statSync(outPath).size

console.log(`Lite build:`)
console.log(`  Window: Greg ${fromGreg} → ${toGreg}   |   Lil ${fromLil} → ${toLil}`)
console.log(`  Entries: ${lite.length} / ${full.length}`)
console.log(`  Size: ${(liteSize / 1024).toFixed(1)} KB (full: ${(fullSize / 1024 / 1024).toFixed(2)} MB)`)
console.log(`  Saved: ${outPath}`)

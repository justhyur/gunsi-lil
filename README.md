# @justhyur/lil-calendar

Offline JavaScript package implementing the **Lil Calendar** — Gunsi's astronomical calendar based on solar equinoxes, structured in five cosmic cycles (Bennu, Mushussu, Utu, Enlil, Lil).

Same logic that runs on `api.gunsi.productions/api/psc/*`, but importable directly into any frontend (Vite, Next, Astro, Svelte, …) or Node project.

## Install (local file ref)

```jsonc
// in any Gunsi app's package.json
"dependencies": {
  "@justhyur/lil-calendar": "file:../gunsi-lil"
}
```

Then `pnpm install` (or `npm i`).

## Usage

```js
import { gregorianToPsc, getCycleInfo, getSolarData } from '@justhyur/lil-calendar'

// PSC date today
gregorianToPsc('2026-05-16')
// → { year: 10210, month: 3, day: 23 }

// Cycle context
const info = getCycleInfo(10210, '2026-05-16')
info.utu.index   // 612
info.enlil.from  // Enlil opening Lil year
info.enlil.lilPhase.phase // 'shar'

// Solar return for a birth date
getSolarData('1990-06-15', '14:30', 60)
```

## Builds

Two entry points with different data payloads:

```js
import { gregorianToPsc } from '@justhyur/lil-calendar'       // lite (default)
import { gregorianToPsc } from '@justhyur/lil-calendar/full'  // full
```

| Build | `solar_events` range | Size (raw) |
|-------|----------------------|------------|
| **lite** (default) | ±500 years from build date | ~175 KB |
| **full** | 9277 BC → 26000 CE (35k entries) | ~7 MB |

Other data files (longitudes 1900–2100, utus, enlils) are shared between builds.

### Rebuilding the lite bundle

The lite window is computed at *build time* (not at runtime). Regenerate when the year rolls over enough that the window drifts, or override the window:

```bash
node scripts/build-lite.mjs
# or with custom range
FROM_GREG=1800 TO_GREG=2300 node scripts/build-lite.mjs
```

## API

All functions are synchronous, pure, and zero-dependency.

| Function | Returns |
|----------|---------|
| `gregorianToPsc(date)` | `{ year, month, day }` or `{ year, day: 'PH'\|'DR' }` |
| `pscToGregorian('PSC10210PH')` | ISO date string |
| `pscObjectToString({ year, month, day })` | PSC string |
| `getYearChain(from, to)` | Map of years → `{ day1, leap, threshold, … }` |
| `getMushussuChain(from, to, now?)` | Map of indices → mushussu data |
| `getUtuChain(from, to, now?)` | Map of indices → utu data |
| `getEnlilChain(from, to)` | Map of indices → enlil data |
| `getEnlilChainLight(from, to)` | Slim version for hover previews |
| `getCycleInfo(lilYear, now?)` | `{ bennu, mushussu, utu, enlil }` |
| `getEnlilData(lilYear)` | Enlil + its utus |
| `getSolarEvents(lilYear)` | 4 solar timestamps |
| `getSolarLongitude(date)` | Sun longitude at noon UTC |
| `getSolarLongitudeAtTime(date, hh:mm, utcOffsetMin)` | Interpolated |
| `getSolarReturn(birthLon, year)` | Datetime of return |
| `getSolarData(birthDate, time, offset, now?)` | Birth + return summary |
| `heToLil(he)`, `lilToHe(lil)` | HE ↔ Lil interop |
| `DATA_LIMITS` | `{ utuCount, enlilCount, leapCount, lilMin, lilMax }` |
| `LIL_PHASES` | Phase boundaries object |

## Data sources

Pre-computed from JPL DE441 ephemeris via `gunsi-astro/generate_data_files.py`. Regenerate the source JSONs there if the model changes.

## License

Private (UNLICENSED). Internal use only across Gunsi Productions OÜ projects.

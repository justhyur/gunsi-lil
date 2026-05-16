import solarEvents     from './data/solar_events.lite.json' with { type: 'json' }
import utus            from './data/utus.json'              with { type: 'json' }
import enlils          from './data/enlils.json'            with { type: 'json' }
import lilPhases       from './data/lil_phases.json'        with { type: 'json' }
import solarLongitudes from './data/solar_longitudes.json'  with { type: 'json' }
import { createLil } from './core.js'

const lil = createLil({ solarEvents, utus, enlils, lilPhases, solarLongitudes })

export const {
  DATA_LIMITS, LIL_PHASES,
  heToLil, lilToHe,
  gregorianToPsc, pscToGregorian, pscObjectToString,
  getYearChain, getMushussuChain, getSolarEvents,
  getCycleInfo, getUtuChain, getEnlilChainLight, getEnlilChain, getEnlilData,
  getSolarLongitude, getSolarLongitudeAtTime, getSolarReturn, getSolarData,
} = lil

export default lil

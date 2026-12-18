/**
 * Multi-version Data Dragon CDN utilities for TFT assets across Sets 15–19+
 * https://ddragon.leagueoflegends.com/
 */

export const DEFAULT_DDRAGON_VERSION = '16.24.1'
export const DDRAGON_BASE_URL = 'https://ddragon.leagueoflegends.com/cdn'

// Historical patch snapshots to resolve icons & names for older sets (Sets 15, 16, 17, 18, 19)
const LEGACY_VERSIONS = ['16.16.1', '16.8.1', '15.24.1']

export interface ResolvedChampionMeta {
  id: string
  name: string
  iconUrl: string
  splashUrl: string
  cost: number
}

export interface ResolvedSimpleMeta {
  id: string
  name: string
  iconUrl: string
}

export interface DDragonCatalog {
  version: string
  champions: Record<string, ResolvedChampionMeta>
  items: Record<string, ResolvedSimpleMeta>
  traits: Record<string, ResolvedSimpleMeta>
  tacticians: Record<string, ResolvedSimpleMeta>
}

let cachedCatalog: { data: DDragonCatalog; timestamp: number } | null = null
const CATALOG_TTL_MS = 6 * 60 * 60 * 1000 // 6 hours

export async function getLatestDDragonVersion(): Promise<string> {
  try {
    const res = await fetch('https://ddragon.leagueoflegends.com/api/versions.json', {
      next: { revalidate: 21600 },
    } as RequestInit)
    if (res.ok) {
      const versions: string[] = await res.json()
      if (versions && versions.length > 0) {
        return versions[0]
      }
    }
  } catch (err) {
    console.warn('[DataDragon] Failed to fetch latest version, using default:', err)
  }
  return DEFAULT_DDRAGON_VERSION
}

async function fetchJsonSafe(url: string): Promise<Record<string, any>> {
  try {
    const res = await fetch(url)
    if (!res.ok) return {}
    const json = await res.json()
    return json.data || {}
  } catch {
    return {}
  }
}

export async function getDDragonCatalog(): Promise<DDragonCatalog> {
  if (cachedCatalog && Date.now() - cachedCatalog.timestamp < CATALOG_TTL_MS) {
    return cachedCatalog.data
  }

  const latestVersion = await getLatestDDragonVersion()
  const versionsToLoad = Array.from(new Set([latestVersion, ...LEGACY_VERSIONS]))

  const champions: Record<string, ResolvedChampionMeta> = {}
  const items: Record<string, ResolvedSimpleMeta> = {}
  const traits: Record<string, ResolvedSimpleMeta> = {}
  const tacticians: Record<string, ResolvedSimpleMeta> = {}

  // Load newest first, then backfill older sets from historical versions
  await Promise.all(
    versionsToLoad.map(async (ver) => {
      const base = `${DDRAGON_BASE_URL}/${ver}/data/en_US`
      const [champData, itemData, traitData, tactData] = await Promise.all([
        fetchJsonSafe(`${base}/tft-champion.json`),
        fetchJsonSafe(`${base}/tft-item.json`),
        fetchJsonSafe(`${base}/tft-trait.json`),
        ver === latestVersion
          ? fetchJsonSafe(`${base}/tft-tactician.json`)
          : Promise.resolve({} as Record<string, any>),
      ])

      return { ver, champData, itemData, traitData, tactData }
    })
  ).then((results) => {
    // Process in order: newest version takes priority
    for (const { ver, champData, itemData, traitData, tactData } of results) {
      for (const [key, entry] of Object.entries(champData)) {
        const id: string = entry?.id || key
        const lower = id.toLowerCase()
        if (!champions[lower]) {
          const iconFile = entry?.image?.icon || entry?.image?.full || `${id}.png`
          const splashFile = entry?.image?.full || iconFile
          champions[lower] = {
            id,
            name: entry?.name || formatFallbackName(id),
            iconUrl: `${DDRAGON_BASE_URL}/${ver}/img/tft-champion/${iconFile}`,
            splashUrl: `${DDRAGON_BASE_URL}/${ver}/img/tft-champion/${splashFile}`,
            cost: entry?.cost ?? entry?.tier ?? 1,
          }
        }
      }

      for (const [key, entry] of Object.entries(itemData)) {
        const id: string = entry?.id || key
        const lower = id.toLowerCase()
        if (!items[lower]) {
          const file = entry?.image?.full || `${id}.png`
          items[lower] = {
            id,
            name: entry?.name || formatFallbackName(id),
            iconUrl: `${DDRAGON_BASE_URL}/${ver}/img/tft-item/${file}`,
          }
        }
      }

      for (const [key, entry] of Object.entries(traitData)) {
        const id: string = entry?.id || key
        const lower = id.toLowerCase()
        if (!traits[lower]) {
          const file = entry?.image?.full || `${id}.png`
          traits[lower] = {
            id,
            name: entry?.name || formatFallbackName(id),
            iconUrl: `${DDRAGON_BASE_URL}/${ver}/img/tft-trait/${file}`,
          }
        }
      }

      for (const [key, entry] of Object.entries(tactData)) {
        const id: string = String(entry?.id || key)
        if (!tacticians[id]) {
          const file = entry?.image?.full || `${id}.png`
          tacticians[id] = {
            id,
            name: entry?.name || `Tactician #${id}`,
            iconUrl: `${DDRAGON_BASE_URL}/${ver}/img/tft-tactician/${file}`,
          }
        }
      }
    }
  })

  const catalog: DDragonCatalog = {
    version: latestVersion,
    champions,
    items,
    traits,
    tacticians,
  }
  cachedCatalog = { data: catalog, timestamp: Date.now() }
  return catalog
}

/**
 * Clean fallback formatting when an ID isn't in Data Dragon
 */
export function formatFallbackName(rawId: string): string {
  return (
    rawId
      .replace(/^(TFT\d+_|DA_\d+_|DA_|TFT_Item_|TFT\d+_Item_|TFT_Trait_|TFT\d+_Trait_)/i, '')
      .replace(/_UniqueTrait$/i, '')
      .replace(/\d+$/, '')
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim() || rawId
  )
}

export function resolveChampion(
  catalog: DDragonCatalog,
  characterId: string
): { name: string; iconUrl: string; splashUrl: string; cost: number } {
  const entry = catalog.champions[characterId.toLowerCase()]
  if (entry) {
    return {
      name: entry.name,
      iconUrl: entry.iconUrl,
      splashUrl: entry.splashUrl,
      cost: entry.cost,
    }
  }

  return {
    name: formatFallbackName(characterId),
    iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-champion/${characterId}.png`,
    splashUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-champion/${characterId}.png`,
    cost: 1,
  }
}

export function resolveItem(
  catalog: DDragonCatalog,
  itemId: string
): { name: string; iconUrl: string } {
  const entry = catalog.items[itemId.toLowerCase()]
  if (entry) {
    return { name: entry.name, iconUrl: entry.iconUrl }
  }

  return {
    name: formatFallbackName(itemId),
    iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-item/${itemId}.png`,
  }
}

export function resolveTrait(
  catalog: DDragonCatalog,
  traitId: string
): { name: string; iconUrl: string } {
  const entry = catalog.traits[traitId.toLowerCase()]
  if (entry) {
    return { name: entry.name, iconUrl: entry.iconUrl }
  }

  return {
    name: formatFallbackName(traitId),
    iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-trait/${traitId}.png`,
  }
}

export function resolveTactician(
  catalog: DDragonCatalog,
  tacticianId: number
): { name: string; iconUrl: string } {
  const entry = catalog.tacticians[String(tacticianId)]
  if (entry) {
    return { name: entry.name, iconUrl: entry.iconUrl }
  }
  return {
    name: `Tactician #${tacticianId}`,
    iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-tactician/${tacticianId}.png`,
  }
}

export function getRankEmblemImage(tier: string, version = DEFAULT_DDRAGON_VERSION): string {
  const validTiers = [
    'IRON',
    'BRONZE',
    'SILVER',
    'GOLD',
    'PLATINUM',
    'EMERALD',
    'DIAMOND',
    'MASTER',
    'GRANDMASTER',
    'CHALLENGER',
  ]
  const upper = (tier || '').toUpperCase()
  const file = validTiers.includes(upper)
    ? upper.charAt(0) + upper.slice(1).toLowerCase()
    : 'Provisional'
  return `${DDRAGON_BASE_URL}/${version}/img/tft-regalia/${file}.png`
}

export function getProfileIconImage(
  profileIconId: number,
  version = DEFAULT_DDRAGON_VERSION
): string {
  return `${DDRAGON_BASE_URL}/${version}/img/profileicon/${profileIconId}.png`
}

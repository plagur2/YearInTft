/**
 * Data Dragon CDN utilities for TFT assets
 * https://ddragon.leagueoflegends.com/
 */

export const DEFAULT_DDRAGON_VERSION = '16.24.1'
export const DDRAGON_BASE_URL = 'https://ddragon.leagueoflegends.com/cdn'

export interface DDragonChampionMeta {
  id: string
  name: string
  tier?: number
  cost?: number
  image: {
    full: string
    icon?: string
    group?: string
  }
}

export interface DDragonItemMeta {
  id: string
  name: string
  image: {
    full: string
    group?: string
  }
}

export interface DDragonTraitMeta {
  id: string
  name: string
  image: {
    full: string
    group?: string
  }
}

export interface DDragonTacticianMeta {
  id: string
  name: string
  tier?: string
  image: {
    full: string
    group?: string
  }
}

export interface DDragonCatalog {
  version: string
  champions: Record<string, DDragonChampionMeta>
  items: Record<string, DDragonItemMeta>
  traits: Record<string, DDragonTraitMeta>
  tacticians: Record<string, DDragonTacticianMeta>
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

export async function getDDragonCatalog(): Promise<DDragonCatalog> {
  if (cachedCatalog && Date.now() - cachedCatalog.timestamp < CATALOG_TTL_MS) {
    return cachedCatalog.data
  }

  const version = await getLatestDDragonVersion()
  const base = `${DDRAGON_BASE_URL}/${version}/data/en_US`

  const [champRes, itemRes, traitRes, tactRes] = await Promise.all([
    fetch(`${base}/tft-champion.json`).catch(() => null),
    fetch(`${base}/tft-item.json`).catch(() => null),
    fetch(`${base}/tft-trait.json`).catch(() => null),
    fetch(`${base}/tft-tactician.json`).catch(() => null),
  ])

  const champions = champRes?.ok ? (await champRes.json()).data || {} : {}
  const items = itemRes?.ok ? (await itemRes.json()).data || {} : {}
  const traits = traitRes?.ok ? (await traitRes.json()).data || {} : {}
  const tacticians = tactRes?.ok ? (await tactRes.json()).data || {} : {}

  const catalog: DDragonCatalog = { version, champions, items, traits, tacticians }
  cachedCatalog = { data: catalog, timestamp: Date.now() }
  return catalog
}

/**
 * Clean fallback formatting when an ID isn't in Data Dragon (e.g. older set)
 */
export function formatFallbackName(rawId: string): string {
  return rawId
    .replace(/^(TFT\d+_|DA_\d+_|DA_|TFT_Item_|TFT\d+_Item_|TFT_Trait_)/i, '')
    .replace(/_UniqueTrait$/i, '')
    .replace(/\d+$/, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim() || rawId
}

export function resolveChampion(
  catalog: DDragonCatalog,
  characterId: string
): { name: string; iconUrl: string; splashUrl: string; cost: number } {
  const entry =
    catalog.champions[characterId] ||
    Object.values(catalog.champions).find(
      (c) => c.id.toLowerCase() === characterId.toLowerCase()
    )

  if (entry) {
    const iconFile = entry.image?.icon || entry.image?.full || `${characterId}.png`
    const splashFile = entry.image?.full || iconFile
    return {
      name: entry.name || formatFallbackName(characterId),
      iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-champion/${iconFile}`,
      splashUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-champion/${splashFile}`,
      cost: entry.cost ?? entry.tier ?? 1,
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
  const entry =
    catalog.items[itemId] ||
    Object.values(catalog.items).find((i) => i.id.toLowerCase() === itemId.toLowerCase())

  if (entry) {
    return {
      name: entry.name || formatFallbackName(itemId),
      iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-item/${entry.image?.full || `${itemId}.png`}`,
    }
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
  const entry =
    catalog.traits[traitId] ||
    Object.values(catalog.traits).find((t) => t.id.toLowerCase() === traitId.toLowerCase())

  if (entry) {
    return {
      name: entry.name || formatFallbackName(traitId),
      iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-trait/${entry.image?.full || `${traitId}.png`}`,
    }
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
    return {
      name: entry.name,
      iconUrl: `${DDRAGON_BASE_URL}/${catalog.version}/img/tft-tactician/${entry.image?.full || `${tacticianId}.png`}`,
    }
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

export function getProfileIconImage(profileIconId: number, version = DEFAULT_DDRAGON_VERSION): string {
  return `${DDRAGON_BASE_URL}/${version}/img/profileicon/${profileIconId}.png`
}

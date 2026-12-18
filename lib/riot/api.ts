// Riot API utility functions with pagination & progressive local caching
import {
  getCachedMatch,
  getAllLocallyCachedMatches,
  cacheMatch,
  getCachedSummoner,
  cacheSummoner,
  getCachedMatchIds,
  cacheMatchIds,
  getCachedRiotAccount,
  cacheRiotAccount,
  getCachedLeagueEntries,
  cacheLeagueEntries,
} from '../db/cache'

const RIOT_API_KEY = process.env.RIOT_API_KEY

if (!RIOT_API_KEY) {
  console.warn('RIOT_API_KEY is not set in environment variables')
}

const MAX_RETRIES = 2
const RETRY_DELAY_MS = 1000

interface PendingRequest<T> {
  promise: Promise<T>
  timestamp: number
}

const pendingRequests = new Map<string, PendingRequest<any>>()
const PENDING_REQUEST_TTL = 30000

function createRequestKey(type: string, ...args: string[]): string {
  return `${type}:${args.join(':')}`
}

async function deduplicateRequest<T>(key: string, fetchFn: () => Promise<T>): Promise<T> {
  const pending = pendingRequests.get(key)
  if (pending) {
    if (Date.now() - pending.timestamp < PENDING_REQUEST_TTL) {
      return pending.promise
    }
    pendingRequests.delete(key)
  }

  const promise = fetchFn()
  pendingRequests.set(key, { promise, timestamp: Date.now() })
  promise.finally(() => pendingRequests.delete(key))
  return promise
}

const getBaseUrl = (region: string) => `https://${region}.api.riotgames.com`
const getRegionalUrl = (region: string) => {
  const regionalMapping: { [key: string]: string } = {
    na1: 'americas',
    br1: 'americas',
    la1: 'americas',
    la2: 'americas',
    euw1: 'europe',
    eun1: 'europe',
    tr1: 'europe',
    ru: 'europe',
    kr: 'asia',
    jp1: 'asia',
    oc1: 'sea',
  }
  return `https://${regionalMapping[region] || 'americas'}.api.riotgames.com`
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export class RateLimitError extends Error {
  retryAfterSeconds: number
  constructor(retryAfterSeconds: number) {
    super(`Riot API rate limited. Retry after ${retryAfterSeconds}s`)
    this.name = 'RateLimitError'
    this.retryAfterSeconds = retryAfterSeconds
  }
}

async function riotFetch(url: string, retries = 0, failFastOn429 = false): Promise<any> {
  try {
    const response = await fetch(url, {
      headers: {
        'X-Riot-Token': RIOT_API_KEY || '',
      },
    })

    if (response.status === 429) {
      const retryAfterHeader = response.headers.get('Retry-After')
      const retryAfterSec = retryAfterHeader ? parseInt(retryAfterHeader, 10) : 15

      if (failFastOn429 || retryAfterSec > 5 || retries >= MAX_RETRIES) {
        throw new RateLimitError(retryAfterSec)
      }

      await sleep(retryAfterSec * 1000)
      return riotFetch(url, retries + 1, failFastOn429)
    }

    if (!response.ok) {
      throw new Error(`Riot API error: ${response.status} ${response.statusText}`)
    }

    return response.json()
  } catch (error) {
    if (error instanceof RateLimitError) throw error

    if (retries < MAX_RETRIES && error instanceof TypeError) {
      const delayMs = RETRY_DELAY_MS * Math.pow(2, retries)
      await sleep(delayMs)
      return riotFetch(url, retries + 1, failFastOn429)
    }

    throw error
  }
}

export async function getSummonerByRiotId(region: string, gameName: string, tagLine: string) {
  const key = createRequestKey('riot-account', region, gameName, tagLine)

  return deduplicateRequest(key, async () => {
    const cachedAccount = await getCachedRiotAccount(region, gameName, tagLine)
    let account: any

    if (cachedAccount) {
      account = cachedAccount
    } else {
      const accountUrl = `${getRegionalUrl(region)}/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`
      account = await riotFetch(accountUrl)
      await cacheRiotAccount(region, account.gameName, account.tagLine, account.puuid, account)
    }

    const summoner = await getSummonerByPuuid(region, account.puuid)

    const result = {
      ...summoner,
      gameName: account.gameName,
      tagLine: account.tagLine,
      riotId: `${account.gameName}#${account.tagLine}`,
    }

    await cacheSummoner(region, account.puuid, summoner, account.gameName, account.tagLine)
    return result
  })
}

export async function getSummonerByName(region: string, summonerName: string) {
  const defaultTags: { [key: string]: string } = {
    na1: 'NA1',
    br1: 'BR1',
    la1: 'LA1',
    la2: 'LA2',
    euw1: 'EUW',
    eun1: 'EUNE',
    tr1: 'TR1',
    ru: 'RU',
    kr: 'KR',
    jp1: 'JP1',
    oc1: 'OCE',
  }

  let gameName: string
  let tagLine: string

  if (summonerName.includes('#')) {
    const parts = summonerName.split('#')
    gameName = parts[0].trim()
    tagLine = parts[1].trim()
  } else {
    gameName = summonerName.trim()
    tagLine = defaultTags[region] || 'NA1'
  }

  return getSummonerByRiotId(region, gameName, tagLine)
}

export async function getSummonerByPuuid(region: string, puuid: string) {
  const key = createRequestKey('summoner', region, puuid)

  return deduplicateRequest(key, async () => {
    const cached = await getCachedSummoner(region, puuid)
    if (cached) return cached

    const url = `${getBaseUrl(region)}/lol/summoner/v4/summoners/by-puuid/${puuid}`
    const summoner = await riotFetch(url)
    await cacheSummoner(region, puuid, summoner)
    return summoner
  })
}

export async function getMatchIdsByPuuid(region: string, puuid: string, count = 20) {
  const key = createRequestKey('match-ids', region, puuid, count.toString())

  return deduplicateRequest(key, async () => {
    const cached = await getCachedMatchIds(region, puuid)
    if (cached && cached.length >= count) {
      return cached.slice(0, count)
    }

    const url = `${getRegionalUrl(region)}/tft/match/v1/matches/by-puuid/${puuid}/ids?count=${count}`
    const matchIds = await riotFetch(url)
    await cacheMatchIds(region, puuid, matchIds)
    return matchIds
  })
}

/**
 * Paginate ALL available match IDs from Riot API for a given scope (year or all-time).
 */
export async function getAllMatchIdsByPuuid(
  region: string,
  puuid: string,
  scopeKey: string,
  options?: { startTime?: number; endTime?: number; maxIds?: number }
): Promise<string[]> {
  const maxIds = options?.maxIds ?? 1000
  const cacheIdentifier = `${puuid}_${scopeKey}`
  const dedupKey = createRequestKey('all-match-ids', region, cacheIdentifier)

  return deduplicateRequest(dedupKey, async () => {
    const cached = await getCachedMatchIds(region, cacheIdentifier)
    if (cached && cached.length > 0) {
      return cached
    }

    const allIds: string[] = []
    const pageSize = 100

    for (let start = 0; start < maxIds; start += pageSize) {
      const params = new URLSearchParams({
        start: String(start),
        count: String(pageSize),
      })
      if (options?.startTime) params.set('startTime', String(options.startTime))
      if (options?.endTime) params.set('endTime', String(options.endTime))

      const url = `${getRegionalUrl(region)}/tft/match/v1/matches/by-puuid/${puuid}/ids?${params.toString()}`
      try {
        const page: string[] = await riotFetch(url, 0, true)
        if (!Array.isArray(page) || page.length === 0) break
        allIds.push(...page)
        if (page.length < pageSize) break
      } catch (err) {
        if (err instanceof RateLimitError && allIds.length > 0) {
          break
        }
        throw err
      }
    }

    if (allIds.length > 0) {
      await cacheMatchIds(region, cacheIdentifier, allIds)
    }
    return allIds
  })
}

export async function getMatchById(region: string, matchId: string, failFastOn429 = false) {
  const key = createRequestKey('match', region, matchId)

  return deduplicateRequest(key, async () => {
    const cached = await getCachedMatch(region, matchId)
    if (cached) return cached

    const url = `${getRegionalUrl(region)}/tft/match/v1/matches/${matchId}`
    const match = await riotFetch(url, 0, failFastOn429)
    await cacheMatch(region, matchId, match)
    return match
  })
}

export async function getLeagueEntries(region: string, puuid: string) {
  const key = createRequestKey('league-entries', region, puuid)

  return deduplicateRequest(key, async () => {
    const cached = await getCachedLeagueEntries(region, puuid)
    if (cached) return cached

    const url = `${getBaseUrl(region)}/tft/league/v1/by-puuid/${puuid}`
    const leagueEntries = await riotFetch(url)
    await cacheLeagueEntries(region, puuid, leagueEntries)
    return leagueEntries
  })
}

export interface ProgressiveMatchesResult {
  matches: any[]
  totalAvailable: number
  cachedCount: number
  newlyFetchedCount: number
  remainingCount: number
  rateLimited: boolean
  retryAfterSeconds?: number
}

/**
 * Loads all cached matches for the scope, then fetches up to `maxNewFetches` uncached matches
 * using an evenly-strided sample across the timeline so ALL sets in the scope appear immediately.
 */
export async function getMatchesProgressively(
  region: string,
  puuid: string,
  scopeKey: string,
  options?: {
    startTime?: number
    endTime?: number
    maxIds?: number
    maxNewFetches?: number
  }
): Promise<ProgressiveMatchesResult> {
  const maxNewFetches = options?.maxNewFetches ?? 40

  let allMatchIds: string[] = []
  let rateLimited = false
  let retryAfterSeconds: number | undefined

  try {
    allMatchIds = await getAllMatchIdsByPuuid(region, puuid, scopeKey, {
      startTime: options?.startTime,
      endTime: options?.endTime,
      maxIds: options?.maxIds ?? 1000,
    })
  } catch (err) {
    if (err instanceof RateLimitError) {
      rateLimited = true
      retryAfterSeconds = err.retryAfterSeconds
      // Fall back to all locally cached matches for this player so UI stays 100% functional
      const localMatches = await getAllLocallyCachedMatches(region)
      const filteredLocal = localMatches.filter((m) => {
        if (!m.info?.participants?.some((p: any) => p.puuid === puuid)) return false
        const dtSec = Math.floor((m.info.game_datetime || 0) / 1000)
        if (options?.startTime && dtSec < options.startTime) return false
        if (options?.endTime && dtSec > options.endTime) return false
        return true
      })
      return {
        matches: filteredLocal,
        totalAvailable: filteredLocal.length,
        cachedCount: filteredLocal.length,
        newlyFetchedCount: 0,
        remainingCount: 0,
        rateLimited: true,
        retryAfterSeconds,
      }
    }
    throw err
  }

  const matchesById = new Map<string, any>()
  const uncachedIds: string[] = []

  // 1. Load every already-cached match instantly
  for (const matchId of allMatchIds) {
    const cached = await getCachedMatch(region, matchId)
    if (cached) {
      matchesById.set(matchId, cached)
    } else {
      uncachedIds.push(matchId)
    }
  }

  // 2. Pick up to maxNewFetches uncached IDs evenly distributed across the timeline
  // so older sets (e.g. Sets 15-18) show up immediately alongside Set 19!
  const toFetch: string[] = []
  if (uncachedIds.length > 0 && maxNewFetches > 0) {
    if (uncachedIds.length <= maxNewFetches) {
      toFetch.push(...uncachedIds)
    } else {
      const step = uncachedIds.length / maxNewFetches
      const pickedIndices = new Set<number>()
      for (let i = 0; i < maxNewFetches; i++) {
        const idx = Math.min(uncachedIds.length - 1, Math.floor(i * step))
        if (!pickedIndices.has(idx)) {
          pickedIndices.add(idx)
          toFetch.push(uncachedIds[idx])
        }
      }
    }
  }

  let newlyFetchedCount = 0

  for (const matchId of toFetch) {
    try {
      const match = await getMatchById(region, matchId, true)
      matchesById.set(matchId, match)
      newlyFetchedCount++
    } catch (err) {
      if (err instanceof RateLimitError) {
        rateLimited = true
        retryAfterSeconds = err.retryAfterSeconds
        break
      }
      console.warn(`[Riot API] Skipping match ${matchId}:`, err)
    }
  }

  // Preserve descending chronological order
  const matches = allMatchIds
    .map((id) => matchesById.get(id))
    .filter((m): m is any => Boolean(m))

  const cachedCount = matches.length
  const remainingCount = Math.max(0, allMatchIds.length - cachedCount)

  return {
    matches,
    totalAvailable: allMatchIds.length,
    cachedCount,
    newlyFetchedCount,
    remainingCount,
    rateLimited,
    retryAfterSeconds,
  }
}

// Legacy helper kept for backwards compatibility
export async function getMatchesInDateRange(
  region: string,
  puuid: string,
  startDate: Date,
  endDate: Date
) {
  const res = await getMatchesProgressively(region, puuid, `range_${startDate.getFullYear()}`, {
    startTime: Math.floor(startDate.getTime() / 1000),
    endTime: Math.floor(endDate.getTime() / 1000),
    maxNewFetches: 40,
  })
  return res.matches
}

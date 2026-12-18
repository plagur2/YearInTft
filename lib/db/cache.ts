import fs from 'fs'
import path from 'path'
import { sql, isDatabaseAvailable } from './client'

// Cache TTL settings (in milliseconds)
const TTL = {
  SUMMONER: 24 * 60 * 60 * 1000, // 24 hours
  MATCH_IDS: 30 * 60 * 1000, // 30 minutes
  RIOT_ACCOUNT: 7 * 24 * 60 * 60 * 1000, // 7 days
  LEAGUE_ENTRIES: 30 * 60 * 1000, // 30 minutes
  // Matches never expire (games are immutable)
}

// ============================================
// LOCAL DISK CACHE FALLBACK (when Postgres is not configured)
// ============================================
const CACHE_DIR = path.join(process.cwd(), '.cache')

function safeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_')
}

function readLocalCache<T>(namespace: string, key: string, ttlMs?: number): T | null {
  try {
    const filePath = path.join(CACHE_DIR, namespace, `${safeKey(key)}.json`)
    if (!fs.existsSync(filePath)) return null
    const raw = fs.readFileSync(filePath, 'utf-8')
    const parsed = JSON.parse(raw) as { timestamp: number; data: T }
    if (ttlMs && Date.now() - parsed.timestamp > ttlMs) {
      return null
    }
    return parsed.data
  } catch {
    return null
  }
}

function writeLocalCache<T>(namespace: string, key: string, data: T): void {
  try {
    const dir = path.join(CACHE_DIR, namespace)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    const filePath = path.join(dir, `${safeKey(key)}.json`)
    fs.writeFileSync(filePath, JSON.stringify({ timestamp: Date.now(), data }))
  } catch {
    // Non-fatal in read-only environments (e.g. serverless)
  }
}

// ============================================
// MATCH CACHING
// ============================================

export async function getAllLocallyCachedMatches(region: string): Promise<any[]> {
  try {
    const dir = path.join(CACHE_DIR, 'matches')
    if (!fs.existsSync(dir)) return []
    const prefix = `${safeKey(region)}_`
    const files = fs.readdirSync(dir).filter((f) => f.startsWith(prefix) && f.endsWith('.json'))
    const matches: any[] = []
    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(dir, file), 'utf-8')
        const parsed = JSON.parse(raw) as { data: any }
        if (parsed?.data?.info?.game_datetime) {
          matches.push(parsed.data)
        }
      } catch {
        // skip corrupted file
      }
    }
    return matches.sort((a, b) => b.info.game_datetime - a.info.game_datetime)
  } catch {
    return []
  }
}

export async function getCachedMatch(region: string, matchId: string): Promise<any | null> {
  if (!isDatabaseAvailable()) {
    return readLocalCache('matches', `${region}_${matchId}`)
  }

  try {
    const result = await sql`
      SELECT match_data
      FROM matches
      WHERE match_id = ${matchId} AND region = ${region}
    `

    if (result.rows && result.rows.length > 0) {
      return result.rows[0].match_data
    }

    return null
  } catch (error) {
    console.error(`[Cache] Error retrieving match ${matchId}:`, error)
    return null
  }
}

export async function cacheMatch(region: string, matchId: string, matchData: any): Promise<void> {
  if (!isDatabaseAvailable()) {
    writeLocalCache('matches', `${region}_${matchId}`, matchData)
    return
  }

  try {
    const gameDatetime = new Date(matchData.info.game_datetime)

    await sql`
      INSERT INTO matches (match_id, region, match_data, game_datetime)
      VALUES (${matchId}, ${region}, ${JSON.stringify(matchData)}, ${gameDatetime.toISOString()})
      ON CONFLICT (match_id) DO NOTHING
    `
  } catch (error) {
    console.error(`[Cache] Error storing match ${matchId}:`, error)
  }
}

// ============================================
// SUMMONER CACHING
// ============================================

export async function getCachedSummoner(region: string, puuid: string): Promise<any | null> {
  if (!isDatabaseAvailable()) {
    return readLocalCache('summoners', `${region}_${puuid}`, TTL.SUMMONER)
  }

  try {
    const result = await sql`
      SELECT summoner_data, updated_at
      FROM summoners
      WHERE puuid = ${puuid} AND region = ${region}
    `

    if (result.rows && result.rows.length > 0) {
      const cached = result.rows[0]
      const age = Date.now() - new Date(cached.updated_at).getTime()
      if (age < TTL.SUMMONER) {
        return cached.summoner_data
      }
    }

    return null
  } catch (error) {
    console.error(`[Cache] Error retrieving summoner ${puuid}:`, error)
    return null
  }
}

export async function cacheSummoner(
  region: string,
  puuid: string,
  summonerData: any,
  gameName?: string,
  tagLine?: string
): Promise<void> {
  if (!isDatabaseAvailable()) {
    writeLocalCache('summoners', `${region}_${puuid}`, summonerData)
    return
  }

  try {
    await sql`
      INSERT INTO summoners (puuid, region, summoner_data, game_name, tag_line, updated_at)
      VALUES (
        ${puuid},
        ${region},
        ${JSON.stringify(summonerData)},
        ${gameName || null},
        ${tagLine || null},
        NOW()
      )
      ON CONFLICT (puuid)
      DO UPDATE SET
        summoner_data = ${JSON.stringify(summonerData)},
        game_name = ${gameName || null},
        tag_line = ${tagLine || null},
        updated_at = NOW()
    `
  } catch (error) {
    console.error(`[Cache] Error storing summoner ${puuid}:`, error)
  }
}

// ============================================
// MATCH IDS CACHING
// ============================================

export async function getCachedMatchIds(region: string, puuid: string): Promise<string[] | null> {
  if (!isDatabaseAvailable()) {
    return readLocalCache<string[]>('match_ids', `${region}_${puuid}`, TTL.MATCH_IDS)
  }

  try {
    const result = await sql`
      SELECT match_ids, created_at
      FROM match_id_lists
      WHERE puuid = ${puuid} AND region = ${region}
    `

    if (result.rows && result.rows.length > 0) {
      const cached = result.rows[0]
      const age = Date.now() - new Date(cached.created_at).getTime()
      if (age < TTL.MATCH_IDS) {
        return cached.match_ids as string[]
      }
    }

    return null
  } catch (error) {
    console.error(`[Cache] Error retrieving match IDs for ${puuid}:`, error)
    return null
  }
}

export async function cacheMatchIds(region: string, puuid: string, matchIds: string[]): Promise<void> {
  if (!isDatabaseAvailable()) {
    writeLocalCache('match_ids', `${region}_${puuid}`, matchIds)
    return
  }

  try {
    await sql`
      INSERT INTO match_id_lists (puuid, region, match_ids, created_at)
      VALUES (${puuid}, ${region}, ${JSON.stringify(matchIds)}, NOW())
      ON CONFLICT (puuid, region)
      DO UPDATE SET
        match_ids = ${JSON.stringify(matchIds)},
        created_at = NOW()
    `
  } catch (error) {
    console.error(`[Cache] Error storing match IDs for ${puuid}:`, error)
  }
}

// ============================================
// RIOT ACCOUNT CACHING
// ============================================

export async function getCachedRiotAccount(
  region: string,
  gameName: string,
  tagLine: string
): Promise<any | null> {
  if (!isDatabaseAvailable()) {
    return readLocalCache(
      'accounts',
      `${region}_${gameName.toLowerCase()}_${tagLine.toLowerCase()}`,
      TTL.RIOT_ACCOUNT
    )
  }

  try {
    const result = await sql`
      SELECT puuid, account_data, updated_at
      FROM riot_accounts
      WHERE LOWER(game_name) = LOWER(${gameName})
        AND LOWER(tag_line) = LOWER(${tagLine})
        AND region = ${region}
    `

    if (result.rows && result.rows.length > 0) {
      const cached = result.rows[0]
      const age = Date.now() - new Date(cached.updated_at).getTime()
      if (age < TTL.RIOT_ACCOUNT) {
        return {
          puuid: cached.puuid,
          ...cached.account_data,
        }
      }
    }

    return null
  } catch (error) {
    console.error(`[Cache] Error retrieving Riot Account ${gameName}#${tagLine}:`, error)
    return null
  }
}

export async function cacheRiotAccount(
  region: string,
  gameName: string,
  tagLine: string,
  puuid: string,
  accountData: any
): Promise<void> {
  if (!isDatabaseAvailable()) {
    writeLocalCache(
      'accounts',
      `${region}_${gameName.toLowerCase()}_${tagLine.toLowerCase()}`,
      { puuid, ...accountData }
    )
    return
  }

  try {
    await sql`
      INSERT INTO riot_accounts (game_name, tag_line, region, puuid, account_data, updated_at)
      VALUES (
        ${gameName},
        ${tagLine},
        ${region},
        ${puuid},
        ${JSON.stringify(accountData)},
        NOW()
      )
      ON CONFLICT (game_name, tag_line, region)
      DO UPDATE SET
        puuid = ${puuid},
        account_data = ${JSON.stringify(accountData)},
        updated_at = NOW()
    `
  } catch (error) {
    console.error(`[Cache] Error storing Riot Account ${gameName}#${tagLine}:`, error)
  }
}

// ============================================
// LEAGUE ENTRIES CACHING
// ============================================

export async function getCachedLeagueEntries(region: string, puuid: string): Promise<any[] | null> {
  if (!isDatabaseAvailable()) {
    return readLocalCache<any[]>('league_entries', `${region}_${puuid}`, TTL.LEAGUE_ENTRIES)
  }

  try {
    const result = await sql`
      SELECT league_data, updated_at
      FROM league_entries
      WHERE summoner_id = ${puuid} AND region = ${region}
    `

    if (result.rows && result.rows.length > 0) {
      const cached = result.rows[0]
      const age = Date.now() - new Date(cached.updated_at).getTime()
      if (age < TTL.LEAGUE_ENTRIES) {
        return cached.league_data as any[]
      }
    }

    return null
  } catch (error) {
    console.error(`[Cache] Error retrieving league entries for ${puuid}:`, error)
    return null
  }
}

export async function cacheLeagueEntries(
  region: string,
  puuid: string,
  leagueData: any[]
): Promise<void> {
  if (!isDatabaseAvailable()) {
    writeLocalCache('league_entries', `${region}_${puuid}`, leagueData)
    return
  }

  try {
    await sql`
      INSERT INTO league_entries (summoner_id, region, league_data, updated_at)
      VALUES (${puuid}, ${region}, ${JSON.stringify(leagueData)}, NOW())
      ON CONFLICT (summoner_id, region)
      DO UPDATE SET
        league_data = ${JSON.stringify(leagueData)},
        updated_at = NOW()
    `
  } catch (error) {
    console.error(`[Cache] Error storing league entries for ${puuid}:`, error)
  }
}

// ============================================
// CACHE CLEANUP
// ============================================

export async function cleanupExpiredCache(): Promise<void> {
  if (!isDatabaseAvailable()) return

  try {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    await sql`
      DELETE FROM match_id_lists
      WHERE created_at < ${twoHoursAgo}
    `
  } catch (error) {
    console.error('[Cache] Error during cleanup:', error)
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { getSummonerByName, getMatchesProgressively, getLeagueEntries } from '@/lib/riot/api'
import { aggregateYearlyStats } from '@/lib/riot/stats-aggregator'
import { getDDragonCatalog } from '@/lib/dataDragon'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const name = searchParams.get('name')
  const region = searchParams.get('region') || 'na1'
  const year = parseInt(searchParams.get('year') || new Date().getFullYear().toString(), 10)
  const scopeParam = searchParams.get('scope') === 'all' ? 'all' : 'year'
  const setParam = searchParams.get('set') || 'all'
  const selectedSet: number | 'all' =
    setParam === 'all' || isNaN(parseInt(setParam, 10)) ? 'all' : parseInt(setParam, 10)
  const batchParam = parseInt(searchParams.get('batch') || '40', 10)
  const maxNewFetches = Number.isNaN(batchParam) ? 40 : Math.min(80, Math.max(0, batchParam))

  if (!name) {
    return NextResponse.json({ error: 'Summoner name is required' }, { status: 400 })
  }

  try {
    const [catalog, summoner] = await Promise.all([
      getDDragonCatalog(),
      getSummonerByName(region, name),
    ])

    const startTime =
      scopeParam === 'year'
        ? Math.floor(new Date(Date.UTC(year, 0, 1, 0, 0, 0)).getTime() / 1000)
        : undefined
    const endTime =
      scopeParam === 'year'
        ? Math.floor(new Date(Date.UTC(year, 11, 31, 23, 59, 59)).getTime() / 1000)
        : undefined
    const scopeKey = scopeParam === 'all' ? 'all_time' : `year_${year}`

    const progressive = await getMatchesProgressively(region, summoner.puuid, scopeKey, {
      startTime,
      endTime,
      maxIds: 1000,
      maxNewFetches,
    })

    if (progressive.matches.length === 0) {
      return NextResponse.json(
        {
          error: progressive.rateLimited
            ? `Riot API rate limit reached. Try again in ${progressive.retryAfterSeconds || 15}s.`
            : `No TFT matches found for ${scopeParam === 'all' ? 'All Time' : year}`,
        },
        { status: progressive.rateLimited ? 429 : 404 }
      )
    }

    let leagueEntries = []
    try {
      leagueEntries = await getLeagueEntries(region, summoner.puuid)
    } catch (error) {
      console.warn('Failed to fetch league entries:', error)
    }

    const stats = aggregateYearlyStats(
      progressive.matches,
      summoner.puuid,
      summoner.riotId,
      region,
      year,
      leagueEntries,
      catalog,
      summoner.summonerLevel,
      summoner.profileIconId,
      {
        scope: scopeParam,
        selectedSet,
        syncStatus: {
          totalAvailable: progressive.totalAvailable,
          cachedCount: progressive.cachedCount,
          remainingCount: progressive.remainingCount,
          newlyFetchedCount: progressive.newlyFetchedCount,
          rateLimited: progressive.rateLimited,
          retryAfterSeconds: progressive.retryAfterSeconds,
        },
      }
    )

    return NextResponse.json(stats)
  } catch (error) {
    console.error('Error generating stats:', error)
    const message = error instanceof Error ? error.message : 'Failed to generate stats'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

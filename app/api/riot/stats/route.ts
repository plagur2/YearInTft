import { NextRequest, NextResponse } from 'next/server'
import { getSummonerByName, getMatchesInDateRange, getLeagueEntries } from '@/lib/riot/api'
import { aggregateYearlyStats } from '@/lib/riot/stats-aggregator'
import { getDDragonCatalog } from '@/lib/dataDragon'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const name = searchParams.get('name')
  const region = searchParams.get('region') || 'na1'
  const year = parseInt(searchParams.get('year') || new Date().getFullYear().toString(), 10)

  if (!name) {
    return NextResponse.json(
      { error: 'Summoner name is required' },
      { status: 400 }
    )
  }

  try {
    // Fetch Data Dragon catalog & summoner in parallel
    const [catalog, summoner] = await Promise.all([
      getDDragonCatalog(),
      getSummonerByName(region, name),
    ])

    // Define date range for the year
    const startDate = new Date(year, 0, 1)
    const endDate = new Date(year, 11, 31, 23, 59, 59)

    // Fetch matches within the date range
    const matches = await getMatchesInDateRange(
      region,
      summoner.puuid,
      startDate,
      endDate
    )

    if (matches.length === 0) {
      return NextResponse.json(
        { error: `No TFT matches found for ${year}` },
        { status: 404 }
      )
    }

    // Fetch league entries (both RANKED_TFT and RANKED_TFT_DOUBLE_UP)
    let leagueEntries = []
    try {
      leagueEntries = await getLeagueEntries(region, summoner.puuid)
    } catch (error) {
      console.warn('Failed to fetch league entries:', error)
    }

    // Aggregate stats with resolved Data Dragon names & images
    const stats = aggregateYearlyStats(
      matches,
      summoner.puuid,
      summoner.riotId,
      region,
      year,
      leagueEntries,
      catalog,
      summoner.summonerLevel,
      summoner.profileIconId
    )

    return NextResponse.json(stats)
  } catch (error) {
    console.error('Error generating stats:', error)
    const message = error instanceof Error ? error.message : 'Failed to generate stats'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}

import type { Match, Participant, LeagueEntry } from '@/types/riot'
import type {
  YearlyStats,
  ModeStats,
  RankSummary,
  DoubleUpDetails,
  DuoPartnerStats,
  SetBreakdownStats,
  SyncStatus,
  UnitStats,
  TraitStats,
  ItemStats,
  CompStats,
  ThreeStarUnitStats,
  RecentMatchSummary,
  PlayerPersona,
  Achievement,
} from '@/types/stats'
import {
  DDragonCatalog,
  resolveChampion,
  resolveItem,
  resolveTrait,
  resolveTactician,
  getRankEmblemImage,
  getProfileIconImage,
} from '@/lib/dataDragon'

interface PlayerMatch {
  match: Match
  participant: Participant
  isDoubleUp: boolean
  partner?: Participant
}

function isDoubleUpMatch(match: Match, participant: Participant): boolean {
  return (
    match.info.queue_id === 1160 ||
    match.info.tft_game_type === 'pairs' ||
    typeof participant.partner_group_id === 'number'
  )
}

function getQueueLabel(match: Match, participant: Participant): RecentMatchSummary['queueType'] {
  if (isDoubleUpMatch(match, participant)) return 'double_up'
  if (match.info.queue_id === 1130 || match.info.tft_game_type === 'turbo') return 'hyper_roll'
  if (match.info.queue_id === 1100 || match.info.queue_id === 1090 || match.info.tft_game_type === 'standard') {
    return 'standard'
  }
  return 'other'
}

function getPartnerDisplayName(partner?: Participant): string | undefined {
  if (!partner) return undefined
  if (partner.riotIdGameName) {
    return partner.riotIdTagline
      ? `${partner.riotIdGameName}#${partner.riotIdTagline}`
      : partner.riotIdGameName
  }
  return 'Duo Partner'
}

function emptyModeStats(): ModeStats {
  return {
    totalGames: 0,
    totalHoursPlayed: 0,
    averagePlacement: 0,
    top4Rate: 0,
    winRate: 0,
    averageGameLength: 0,
    averageLevel: 0,
    level9PlusCount: 0,
    level9PlusRate: 0,
    level10Count: 0,
    longestTop4Streak: 0,
    longestWinStreak: 0,
    placementDistribution: [0, 0, 0, 0, 0, 0, 0, 0],
    favoriteUnits: [],
    favoriteTraits: [],
    favoriteItems: [],
    favoriteComps: [],
    threeStarUnits: [],
    recentMatches: [],
  }
}

function aggregateModeStats(
  playerMatches: PlayerMatch[],
  catalog: DDragonCatalog
): ModeStats {
  const totalGames = playerMatches.length
  if (totalGames === 0) return emptyModeStats()

  const totalGameTime = playerMatches.reduce((sum, m) => sum + (m.match.info.game_length || 0), 0)
  const placements = playerMatches.map((m) => m.participant.placement)
  const averagePlacement = placements.reduce((a, b) => a + b, 0) / totalGames
  const top4Count = placements.filter((p) => p <= 4).length
  const winCount = placements.filter((p) => (mIsWin(p, false))).length

  // For mode win rate: in pure doubleUp mode, 1st place team is placement <= 2; otherwise placement === 1
  const allDoubleUp = playerMatches.every((m) => m.isDoubleUp)
  const effectiveWinCount = playerMatches.filter((m) =>
    allDoubleUp ? m.participant.placement <= 2 : m.participant.placement === 1
  ).length

  const placementDistribution = [0, 0, 0, 0, 0, 0, 0, 0]
  placements.forEach((p) => {
    if (p >= 1 && p <= 8) placementDistribution[p - 1]++
  })

  // Levels
  const totalLevels = playerMatches.reduce((sum, m) => sum + (m.participant.level || 0), 0)
  const level9PlusCount = playerMatches.filter((m) => (m.participant.level || 0) >= 9).length
  const level10Count = playerMatches.filter((m) => (m.participant.level || 0) >= 10).length

  // Streaks (chronological)
  const chronological = [...playerMatches].sort(
    (a, b) => a.match.info.game_datetime - b.match.info.game_datetime
  )
  let longestTop4Streak = 0
  let currentTop4Streak = 0
  let longestWinStreak = 0
  let currentWinStreak = 0

  for (const pm of chronological) {
    const p = pm.participant.placement
    if (p <= 4) {
      currentTop4Streak++
      if (currentTop4Streak > longestTop4Streak) longestTop4Streak = currentTop4Streak
    } else {
      currentTop4Streak = 0
    }

    const isWin = pm.isDoubleUp ? p <= 2 : p === 1
    if (isWin) {
      currentWinStreak++
      if (currentWinStreak > longestWinStreak) longestWinStreak = currentWinStreak
    } else {
      currentWinStreak = 0
    }
  }

  // Units & 3-stars
  const unitMap = new Map<
    string,
    {
      setNumber: number
      count: number
      placements: number[]
      wins: number
      top4s: number
      threeStars: number
      items: Map<string, number>
    }
  >()
  const threeStarMap = new Map<string, { count: number; placements: number[] }>()

  for (const { match, participant, isDoubleUp } of playerMatches) {
    const setNumber = match.info.tft_set_number
    for (const unit of participant.units || []) {
      const existing = unitMap.get(unit.character_id) || {
        setNumber,
        count: 0,
        placements: [],
        wins: 0,
        top4s: 0,
        threeStars: 0,
        items: new Map<string, number>(),
      }
      existing.count++
      existing.placements.push(participant.placement)
      if (participant.placement <= 4) existing.top4s++
      if (isDoubleUp ? participant.placement <= 2 : participant.placement === 1) existing.wins++
      if (unit.tier >= 3) {
        existing.threeStars++
        const ts = threeStarMap.get(unit.character_id) || { count: 0, placements: [] }
        ts.count++
        ts.placements.push(participant.placement)
        threeStarMap.set(unit.character_id, ts)
      }
      for (const itemName of unit.itemNames || []) {
        existing.items.set(itemName, (existing.items.get(itemName) || 0) + 1)
      }
      unitMap.set(unit.character_id, existing)
    }
  }

  const favoriteUnits: UnitStats[] = Array.from(unitMap.entries())
    .map(([unitId, data]) => {
      const meta = resolveChampion(catalog, unitId)
      let favoriteItem: UnitStats['favoriteItem']
      if (data.items.size > 0) {
        const [topItemId] = Array.from(data.items.entries()).sort((a, b) => b[1] - a[1])[0]
        const itemMeta = resolveItem(catalog, topItemId)
        favoriteItem = { itemId: topItemId, name: itemMeta.name, iconUrl: itemMeta.iconUrl }
      }
      return {
        unitId,
        name: meta.name,
        iconUrl: meta.iconUrl,
        splashUrl: meta.splashUrl,
        cost: meta.cost,
        setNumber: data.setNumber,
        timesPlayed: data.count,
        averagePlacement:
          Math.round((data.placements.reduce((a, b) => a + b, 0) / data.placements.length) * 10) / 10,
        top4Rate: Math.round((data.top4s / data.count) * 100),
        winRate: Math.round((data.wins / data.count) * 100),
        threeStarCount: data.threeStars,
        favoriteItem,
      }
    })
    .sort((a, b) => b.timesPlayed - a.timesPlayed || a.averagePlacement - b.averagePlacement)
    .slice(0, 8)

  const threeStarUnits: ThreeStarUnitStats[] = Array.from(threeStarMap.entries())
    .map(([unitId, data]) => {
      const meta = resolveChampion(catalog, unitId)
      return {
        unitId,
        name: meta.name,
        iconUrl: meta.iconUrl,
        splashUrl: meta.splashUrl,
        cost: meta.cost,
        count: data.count,
        averagePlacement:
          Math.round((data.placements.reduce((a, b) => a + b, 0) / data.placements.length) * 10) / 10,
      }
    })
    .sort((a, b) => b.cost - a.cost || b.count - a.count)
    .slice(0, 8)

  // Traits
  const traitMap = new Map<
    string,
    { count: number; placements: number[]; prismaticCount: number; goldPlusCount: number }
  >()
  for (const { participant } of playerMatches) {
    for (const trait of (participant.traits || []).filter((t) => t.style > 0)) {
      const existing = traitMap.get(trait.name) || {
        count: 0,
        placements: [],
        prismaticCount: 0,
        goldPlusCount: 0,
      }
      existing.count++
      existing.placements.push(participant.placement)
      if (trait.style >= 4) existing.prismaticCount++
      if (trait.style >= 3) existing.goldPlusCount++
      traitMap.set(trait.name, existing)
    }
  }

  const favoriteTraits: TraitStats[] = Array.from(traitMap.entries())
    .map(([traitId, data]) => {
      const meta = resolveTrait(catalog, traitId)
      return {
        traitId,
        name: meta.name,
        iconUrl: meta.iconUrl,
        timesPlayed: data.count,
        averagePlacement:
          Math.round((data.placements.reduce((a, b) => a + b, 0) / data.placements.length) * 10) / 10,
        prismaticCount: data.prismaticCount,
        goldPlusCount: data.goldPlusCount,
      }
    })
    .sort((a, b) => b.timesPlayed - a.timesPlayed || a.averagePlacement - b.averagePlacement)
    .slice(0, 8)

  // Items
  const itemMap = new Map<string, { count: number; placements: number[]; top4s: number }>()
  for (const { participant } of playerMatches) {
    for (const unit of participant.units || []) {
      for (const itemId of unit.itemNames || []) {
        const existing = itemMap.get(itemId) || { count: 0, placements: [], top4s: 0 }
        existing.count++
        existing.placements.push(participant.placement)
        if (participant.placement <= 4) existing.top4s++
        itemMap.set(itemId, existing)
      }
    }
  }

  const favoriteItems: ItemStats[] = Array.from(itemMap.entries())
    .map(([itemId, data]) => {
      const meta = resolveItem(catalog, itemId)
      return {
        itemId,
        name: meta.name,
        iconUrl: meta.iconUrl,
        timesUsed: data.count,
        averagePlacement:
          Math.round((data.placements.reduce((a, b) => a + b, 0) / data.placements.length) * 10) / 10,
        top4Rate: Math.round((data.top4s / data.count) * 100),
      }
    })
    .sort((a, b) => b.timesUsed - a.timesUsed)
    .slice(0, 8)

  // Compositions (group by top 2 active traits sorted by style & num_units)
  const compMap = new Map<
    string,
    {
      traitIds: string[]
      traitStyles: Map<string, number>
      unitCounts: Map<string, number>
      placements: number[]
      wins: number
      top4s: number
    }
  >()

  for (const { participant, isDoubleUp } of playerMatches) {
    const activeTraits = (participant.traits || [])
      .filter((t) => t.style > 0 && !t.name.includes('UniqueTrait'))
      .sort((a, b) => b.style - a.style || b.num_units - a.num_units)
      .slice(0, 2)

    if (activeTraits.length === 0) continue

    const sortedIds = activeTraits.map((t) => t.name).sort()
    const compKey = sortedIds.join('+')

    const existing = compMap.get(compKey) || {
      traitIds: activeTraits.map((t) => t.name),
      traitStyles: new Map<string, number>(),
      unitCounts: new Map<string, number>(),
      placements: [],
      wins: 0,
      top4s: 0,
    }
    existing.placements.push(participant.placement)
    if (participant.placement <= 4) existing.top4s++
    if (isDoubleUp ? participant.placement <= 2 : participant.placement === 1) existing.wins++

    for (const t of activeTraits) {
      const prevStyle = existing.traitStyles.get(t.name) || 0
      if (t.style > prevStyle) existing.traitStyles.set(t.name, t.style)
    }
    for (const u of participant.units || []) {
      existing.unitCounts.set(u.character_id, (existing.unitCounts.get(u.character_id) || 0) + 1)
    }

    compMap.set(compKey, existing)
  }

  const favoriteComps: CompStats[] = Array.from(compMap.values())
    .sort((a, b) => b.placements.length - a.placements.length)
    .slice(0, 5)
    .map((data) => {
      const traits = data.traitIds.map((traitId) => {
        const meta = resolveTrait(catalog, traitId)
        return {
          traitId,
          name: meta.name,
          iconUrl: meta.iconUrl,
          style: data.traitStyles.get(traitId) || 1,
        }
      })
      const coreUnits = Array.from(data.unitCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([unitId]) => {
          const meta = resolveChampion(catalog, unitId)
          return { unitId, name: meta.name, iconUrl: meta.iconUrl, cost: meta.cost }
        })

      return {
        name: traits.map((t) => t.name).join(' / '),
        traits,
        coreUnits,
        gamesPlayed: data.placements.length,
        averagePlacement:
          Math.round((data.placements.reduce((a, b) => a + b, 0) / data.placements.length) * 10) / 10,
        top4Rate: Math.round((data.top4s / data.placements.length) * 100),
        winRate: Math.round((data.wins / data.placements.length) * 100),
      }
    })

  // Recent matches (newest first)
  const recentMatches: RecentMatchSummary[] = [...playerMatches]
    .sort((a, b) => b.match.info.game_datetime - a.match.info.game_datetime)
    .slice(0, 15)
    .map(({ match, participant, isDoubleUp, partner }) => {
      const topTraitRaw = (participant.traits || [])
        .filter((t) => t.style > 0 && !t.name.includes('UniqueTrait'))
        .sort((a, b) => b.style - a.style || b.num_units - a.num_units)[0]

      const carryRaw = [...(participant.units || [])].sort(
        (a, b) =>
          (b.itemNames?.length || 0) - (a.itemNames?.length || 0) ||
          b.tier - a.tier ||
          b.rarity - a.rarity
      )[0]

      const carryMeta = carryRaw ? resolveChampion(catalog, carryRaw.character_id) : undefined

      return {
        matchId: match.metadata.match_id,
        date: new Date(match.info.game_datetime).toISOString(),
        setNumber: match.info.tft_set_number,
        queueType: getQueueLabel(match, participant),
        placement: participant.placement,
        teamPlacement: isDoubleUp ? Math.ceil(participant.placement / 2) : undefined,
        level: participant.level,
        gameLengthMinutes: Math.round((match.info.game_length || 0) / 60),
        partnerName: isDoubleUp ? getPartnerDisplayName(partner) : undefined,
        topTrait: topTraitRaw ? resolveTrait(catalog, topTraitRaw.name).name : undefined,
        carryUnit: carryMeta
          ? { name: carryMeta.name, iconUrl: carryMeta.iconUrl, tier: carryRaw.tier }
          : undefined,
      }
    })

  return {
    totalGames,
    totalHoursPlayed: Math.round((totalGameTime / 3600) * 10) / 10,
    averagePlacement: Math.round(averagePlacement * 10) / 10,
    top4Rate: Math.round((top4Count / totalGames) * 100),
    winRate: Math.round(((allDoubleUp ? effectiveWinCount : winCount) / totalGames) * 100),
    averageGameLength: Math.round(totalGameTime / totalGames / 60),
    averageLevel: Math.round((totalLevels / totalGames) * 10) / 10,
    level9PlusCount,
    level9PlusRate: Math.round((level9PlusCount / totalGames) * 100),
    level10Count,
    longestTop4Streak,
    longestWinStreak,
    placementDistribution,
    favoriteUnits,
    favoriteTraits,
    favoriteItems,
    favoriteComps,
    threeStarUnits,
    recentMatches,
  }
}

function mIsWin(placement: number, isDoubleUp: boolean): boolean {
  return isDoubleUp ? placement <= 2 : placement === 1
}

function buildRankSummary(
  entry: LeagueEntry | undefined,
  queueType: 'RANKED_TFT' | 'RANKED_TFT_DOUBLE_UP',
  version: string
): RankSummary {
  if (!entry) {
    return {
      queueType,
      tier: 'UNRANKED',
      division: '',
      lp: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      emblemUrl: getRankEmblemImage('PROVISIONAL', version),
      unranked: true,
      hotStreak: false,
    }
  }

  const total = entry.wins + entry.losses
  return {
    queueType,
    tier: entry.tier,
    division: entry.rank,
    lp: entry.leaguePoints,
    wins: entry.wins,
    losses: entry.losses,
    winRate: total > 0 ? Math.round((entry.wins / total) * 100) : 0,
    emblemUrl: getRankEmblemImage(entry.tier, version),
    unranked: false,
    hotStreak: Boolean(entry.hotStreak),
  }
}

function buildDoubleUpDetails(doubleUpMatches: PlayerMatch[]): DoubleUpDetails {
  const totalGames = doubleUpMatches.length
  if (totalGames === 0) {
    return {
      totalGames: 0,
      totalHoursPlayed: 0,
      averageTeamPlacement: 0,
      firstPlaceTeamCount: 0,
      firstPlaceTeamRate: 0,
      top2TeamCount: 0,
      top2TeamRate: 0,
      teamPlacementDistribution: [0, 0, 0, 0],
      partners: [],
    }
  }

  const totalTime = doubleUpMatches.reduce((sum, m) => sum + (m.match.info.game_length || 0), 0)
  const teamDist = [0, 0, 0, 0]
  let teamPlacementSum = 0
  let firstPlaceCount = 0
  let top2Count = 0

  const partnerMap = new Map<
    string,
    { name: string; games: number; teamPlacementSum: number; firsts: number; top2s: number }
  >()

  for (const { participant, partner } of doubleUpMatches) {
    const teamPlace = Math.min(4, Math.max(1, Math.ceil(participant.placement / 2)))
    teamDist[teamPlace - 1]++
    teamPlacementSum += teamPlace
    if (teamPlace === 1) firstPlaceCount++
    if (teamPlace <= 2) top2Count++

    if (partner) {
      const pName = getPartnerDisplayName(partner) || 'Duo Partner'
      const existing = partnerMap.get(partner.puuid) || {
        name: pName,
        games: 0,
        teamPlacementSum: 0,
        firsts: 0,
        top2s: 0,
      }
      existing.games++
      existing.teamPlacementSum += teamPlace
      if (teamPlace === 1) existing.firsts++
      if (teamPlace <= 2) existing.top2s++
      partnerMap.set(partner.puuid, existing)
    }
  }

  const partners: DuoPartnerStats[] = Array.from(partnerMap.entries())
    .map(([puuid, data]) => ({
      puuid,
      name: data.name,
      gamesPlayed: data.games,
      averageTeamPlacement: Math.round((data.teamPlacementSum / data.games) * 10) / 10,
      firstPlaceCount: data.firsts,
      top2Count: data.top2s,
      firstPlaceRate: Math.round((data.firsts / data.games) * 100),
      top2Rate: Math.round((data.top2s / data.games) * 100),
    }))
    .sort((a, b) => b.gamesPlayed - a.gamesPlayed || a.averageTeamPlacement - b.averageTeamPlacement)

  return {
    totalGames,
    totalHoursPlayed: Math.round((totalTime / 3600) * 10) / 10,
    averageTeamPlacement: Math.round((teamPlacementSum / totalGames) * 10) / 10,
    firstPlaceTeamCount: firstPlaceCount,
    firstPlaceTeamRate: Math.round((firstPlaceCount / totalGames) * 100),
    top2TeamCount: top2Count,
    top2TeamRate: Math.round((top2Count / totalGames) * 100),
    teamPlacementDistribution: teamDist,
    partners,
  }
}

function computePersona(all: ModeStats, doubleUp: DoubleUpDetails): PlayerPersona {
  const doubleUpShare = all.totalGames > 0 ? doubleUp.totalGames / all.totalGames : 0

  if (doubleUpShare >= 0.4 && doubleUp.top2TeamRate >= 60) {
    return {
      title: 'Double Up Carry',
      tagline: `You and your duo dominated the lobby with a ${doubleUp.top2TeamRate}% Top 2 team rate.`,
      badge: 'DUO DIFF',
    }
  }
  if (all.level9PlusRate >= 55) {
    return {
      title: 'Fast 9 Architect',
      tagline: `Greeding for the late game — you hit Level 9+ in ${all.level9PlusRate}% of your matches.`,
      badge: 'FAST 9',
    }
  }
  if (all.top4Rate >= 65) {
    return {
      title: 'Lobby Boss',
      tagline: `Relentless consistency with a ${all.top4Rate}% Top 4 rate and ${all.averagePlacement} avg placement.`,
      badge: 'TOP 4 MACHINE',
    }
  }
  if (all.threeStarUnits.length >= 5) {
    return {
      title: '3-Star Highroller',
      tagline: `You live for the golden glow — hitting ${all.threeStarUnits.reduce((s, u) => s + u.count, 0)} three-star champions.`,
      badge: '3-STAR MAGNET',
    }
  }
  if (all.winRate >= 20) {
    return {
      title: 'First or Eighth',
      tagline: `Playing for the crown with a ${all.winRate}% win rate across ${all.totalGames} games.`,
      badge: 'CROWN CHASER',
    }
  }
  return {
    title: 'Convergence Tactician',
    tagline: `Battle-tested across ${all.totalGames} games and ${all.totalHoursPlayed} hours on the board.`,
    badge: 'TACTICIAN',
  }
}

function computeAchievements(
  all: ModeStats,
  doubleUp: DoubleUpDetails,
  soloRank: RankSummary,
  doubleUpRank: RankSummary
): Achievement[] {
  const achievements: Achievement[] = []

  if (doubleUp.totalGames > 0) {
    const topPartner = doubleUp.partners[0]
    achievements.push({
      id: 'dynamic-duo',
      title: 'Dynamic Duo',
      description: topPartner
        ? `Queued ${topPartner.gamesPlayed} Double Up games with ${topPartner.name} (${topPartner.top2Rate}% Top 2).`
        : `Played ${doubleUp.totalGames} Double Up matches with a ${doubleUp.top2TeamRate}% Top 2 rate.`,
      metric: `${doubleUp.totalGames} DU Games`,
      rarity: doubleUp.top2TeamRate >= 65 ? 'legendary' : 'epic',
    })
  }

  if (!doubleUpRank.unranked) {
    achievements.push({
      id: 'double-up-ranked',
      title: 'Double Up Climber',
      description: `Reached ${doubleUpRank.tier} ${doubleUpRank.division} (${doubleUpRank.lp} LP) in Ranked Double Up.`,
      metric: `${doubleUpRank.wins}W - ${doubleUpRank.losses}L`,
      rarity: ['MASTER', 'GRANDMASTER', 'CHALLENGER', 'DIAMOND', 'EMERALD'].includes(doubleUpRank.tier)
        ? 'legendary'
        : ['GOLD', 'PLATINUM'].includes(doubleUpRank.tier)
        ? 'epic'
        : 'rare',
    })
  }

  if (all.level10Count > 0) {
    achievements.push({
      id: 'level-10',
      title: 'Level 10 Ascension',
      description: `Reached max board cap Level 10 in ${all.level10Count} ${all.level10Count === 1 ? 'game' : 'games'}.`,
      metric: `${all.level10Count}× Lv.10`,
      rarity: all.level10Count >= 5 ? 'legendary' : 'epic',
    })
  }

  const totalThreeStars = all.threeStarUnits.reduce((s, u) => s + u.count, 0)
  const highCostThreeStar = all.threeStarUnits.find((u) => u.cost >= 4)
  if (totalThreeStars > 0) {
    achievements.push({
      id: 'three-star-club',
      title: highCostThreeStar ? `${highCostThreeStar.cost}-Cost 3-Star!` : 'Golden Board',
      description: highCostThreeStar
        ? `Hit 3-star ${highCostThreeStar.name} (${highCostThreeStar.cost}-cost) among ${totalThreeStars} total 3-star units.`
        : `Forged ${totalThreeStars} three-star champions across your games.`,
      metric: `${totalThreeStars} 3★ Units`,
      rarity: highCostThreeStar ? 'legendary' : 'rare',
    })
  }

  const totalPrismatic = all.favoriteTraits.reduce((s, t) => s + t.prismaticCount, 0)
  if (totalPrismatic > 0) {
    const topPrismatic = [...all.favoriteTraits].sort((a, b) => b.prismaticCount - a.prismaticCount)[0]
    achievements.push({
      id: 'prismatic-touch',
      title: 'Prismatic Touch',
      description: `Activated prismatic traits ${totalPrismatic} times, led by ${topPrismatic.name}.`,
      metric: `${totalPrismatic}× Prismatic`,
      rarity: 'legendary',
    })
  }

  if (all.longestTop4Streak >= 3) {
    achievements.push({
      id: 'hot-streak',
      title: 'Unstoppable Streak',
      description: `Rattled off ${all.longestTop4Streak} consecutive Top 4 finishes in a row.`,
      metric: `${all.longestTop4Streak} Streak`,
      rarity: all.longestTop4Streak >= 6 ? 'legendary' : 'epic',
    })
  }

  if (!soloRank.unranked) {
    achievements.push({
      id: 'solo-ranked',
      title: 'Solo Ladder Grinder',
      description: `Holding ${soloRank.tier} ${soloRank.division} (${soloRank.lp} LP) in Ranked TFT.`,
      metric: `${soloRank.wins}W - ${soloRank.losses}L`,
      rarity: ['MASTER', 'GRANDMASTER', 'CHALLENGER', 'DIAMOND'].includes(soloRank.tier)
        ? 'legendary'
        : 'rare',
    })
  }

  return achievements.slice(0, 6)
}

function buildSetBreakdown(
  allPlayerMatches: PlayerMatch[],
  catalog: DDragonCatalog
): SetBreakdownStats[] {
  const bySet = new Map<number, PlayerMatch[]>()
  for (const pm of allPlayerMatches) {
    const s = pm.match.info.tft_set_number
    const list = bySet.get(s) || []
    list.push(pm)
    bySet.set(s, list)
  }

  return Array.from(bySet.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([setNumber, list]) => {
      const totalGames = list.length
      const doubleUpGames = list.filter((m) => m.isDoubleUp).length
      const soloGames = totalGames - doubleUpGames
      const avg =
        list.reduce((sum, m) => sum + m.participant.placement, 0) / totalGames
      const top4 = list.filter((m) => m.participant.placement <= 4).length
      const wins = list.filter((m) =>
        m.isDoubleUp ? m.participant.placement <= 2 : m.participant.placement === 1
      ).length

      const champCounts = new Map<string, number>()
      const traitCounts = new Map<string, number>()
      for (const { participant } of list) {
        for (const u of participant.units || []) {
          champCounts.set(u.character_id, (champCounts.get(u.character_id) || 0) + 1)
        }
        for (const t of (participant.traits || []).filter(
          (tr) => tr.style > 0 && !tr.name.includes('UniqueTrait')
        )) {
          traitCounts.set(t.name, (traitCounts.get(t.name) || 0) + 1)
        }
      }

      const topChampId = Array.from(champCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0]
      const topTraitId = Array.from(traitCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0]

      const topChampMeta = topChampId ? resolveChampion(catalog, topChampId) : undefined
      const topTraitMeta = topTraitId ? resolveTrait(catalog, topTraitId) : undefined

      return {
        setNumber,
        totalGames,
        soloGames,
        doubleUpGames,
        averagePlacement: Math.round(avg * 10) / 10,
        top4Rate: Math.round((top4 / totalGames) * 100),
        winRate: Math.round((wins / totalGames) * 100),
        topChampion: topChampMeta
          ? { name: topChampMeta.name, iconUrl: topChampMeta.iconUrl }
          : undefined,
        topTrait: topTraitMeta
          ? { name: topTraitMeta.name, iconUrl: topTraitMeta.iconUrl }
          : undefined,
      }
    })
}

export function aggregateYearlyStats(
  matches: Match[],
  puuid: string,
  summonerName: string,
  region: string,
  year: number,
  leagueEntries: LeagueEntry[] = [],
  catalog: DDragonCatalog,
  summonerLevel = 0,
  profileIconId = 29,
  options?: {
    scope?: 'year' | 'all'
    selectedSet?: number | 'all'
    syncStatus?: SyncStatus
  }
): YearlyStats {
  const scope = options?.scope ?? 'year'
  const selectedSet = options?.selectedSet ?? 'all'

  const allPlayerMatches: PlayerMatch[] = matches
    .map((match): PlayerMatch | null => {
      const participant = match.info.participants.find((p) => p.puuid === puuid)
      if (!participant) return null
      const isDoubleUp = isDoubleUpMatch(match, participant)
      const partner =
        isDoubleUp && typeof participant.partner_group_id === 'number'
          ? match.info.participants.find(
              (p) => p.partner_group_id === participant.partner_group_id && p.puuid !== puuid
            )
          : undefined
      return { match, participant, isDoubleUp, partner }
    })
    .filter((m): m is PlayerMatch => m !== null)

  // Always compute full set breakdown across all loaded matches in scope
  const setBreakdown = buildSetBreakdown(allPlayerMatches, catalog)
  const setsPlayed = setBreakdown.map((s) => s.setNumber)
  const mostPlayedSet =
    [...setBreakdown].sort((a, b) => b.totalGames - a.totalGames)[0]?.setNumber || 0

  // Filter by selected set if a specific set was requested
  const playerMatches =
    selectedSet === 'all'
      ? allPlayerMatches
      : allPlayerMatches.filter((m) => m.match.info.tft_set_number === selectedSet)

  const soloMatches = playerMatches.filter((m) => !m.isDoubleUp)
  const doubleUpMatches = playerMatches.filter((m) => m.isDoubleUp)

  const allStats = aggregateModeStats(playerMatches, catalog)
  const soloStats = aggregateModeStats(soloMatches, catalog)
  const doubleUpStats = aggregateModeStats(doubleUpMatches, catalog)
  const doubleUpDetails = buildDoubleUpDetails(doubleUpMatches)

  // Favorite Little Legend (companion)
  const companionCounts = new Map<number, number>()
  playerMatches.forEach(({ participant }) => {
    if (participant.companion?.item_ID) {
      const id = participant.companion.item_ID
      companionCounts.set(id, (companionCounts.get(id) || 0) + 1)
    }
  })

  let favoriteLittleLegend: YearlyStats['playstyle']['favoriteLittleLegend']
  if (companionCounts.size > 0) {
    const [tacticianId, timesUsed] = Array.from(companionCounts.entries()).sort(
      (a, b) => b[1] - a[1]
    )[0]
    const tactMeta = resolveTactician(catalog, tacticianId)
    favoriteLittleLegend = {
      tacticianId,
      name: tactMeta.name,
      iconUrl: tactMeta.iconUrl,
      timesUsed,
    }
  }

  // Ranked Solo & Ranked Double Up
  const soloEntry = leagueEntries.find((e) => e.queueType === 'RANKED_TFT')
  const doubleUpEntry = leagueEntries.find((e) => e.queueType === 'RANKED_TFT_DOUBLE_UP')

  const soloRank = buildRankSummary(soloEntry, 'RANKED_TFT', catalog.version)
  const doubleUpRank = buildRankSummary(doubleUpEntry, 'RANKED_TFT_DOUBLE_UP', catalog.version)

  const persona = computePersona(allStats, doubleUpDetails)
  const achievements = computeAchievements(allStats, doubleUpDetails, soloRank, doubleUpRank)

  return {
    year,
    scope,
    selectedSet,
    ddragonVersion: catalog.version,
    syncStatus: options?.syncStatus ?? {
      totalAvailable: allPlayerMatches.length,
      cachedCount: allPlayerMatches.length,
      remainingCount: 0,
      newlyFetchedCount: 0,
      rateLimited: false,
    },
    setBreakdown,
    summoner: {
      name: summonerName,
      level: summonerLevel,
      profileIconId,
      profileIconUrl: getProfileIconImage(profileIconId, catalog.version),
      region,
    },
    modes: {
      all: allStats,
      solo: soloStats,
      doubleUp: doubleUpStats,
    },
    ranked: {
      solo: soloRank,
      doubleUp: doubleUpRank,
    },
    doubleUpDetails,
    playstyle: {
      mostPlayedSet,
      setsPlayed,
      favoriteLittleLegend,
      persona,
    },
    achievements,
  }
}

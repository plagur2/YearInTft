// Aggregated Statistics Types for Year in TFT

export interface YearlyStats {
  year: number
  scope: 'year' | 'all'
  selectedSet: number | 'all'
  ddragonVersion: string
  syncStatus: SyncStatus
  setBreakdown: SetBreakdownStats[]
  summoner: {
    name: string
    level: number
    profileIconId: number
    profileIconUrl: string
    region: string
  }
  modes: {
    all: ModeStats
    solo: ModeStats
    doubleUp: ModeStats
  }
  ranked: {
    solo: RankSummary
    doubleUp: RankSummary
  }
  doubleUpDetails: DoubleUpDetails
  playstyle: {
    mostPlayedSet: number
    setsPlayed: number[]
    favoriteLittleLegend?: {
      tacticianId: number
      name: string
      iconUrl: string
      timesUsed: number
    }
    persona: PlayerPersona
  }
  achievements: Achievement[]
}

export interface SyncStatus {
  totalAvailable: number
  cachedCount: number
  remainingCount: number
  newlyFetchedCount: number
  rateLimited: boolean
  retryAfterSeconds?: number
}

export interface SetBreakdownStats {
  setNumber: number
  totalGames: number
  soloGames: number
  doubleUpGames: number
  averagePlacement: number
  top4Rate: number
  winRate: number
  topChampion?: {
    name: string
    iconUrl: string
  }
  topTrait?: {
    name: string
    iconUrl: string
  }
}

export interface ModeStats {
  totalGames: number
  totalHoursPlayed: number
  averagePlacement: number
  top4Rate: number
  winRate: number
  averageGameLength: number
  averageLevel: number
  level9PlusCount: number
  level9PlusRate: number
  level10Count: number
  longestTop4Streak: number
  longestWinStreak: number
  placementDistribution: number[] // index 0 = 1st, ..., index 7 = 8th
  favoriteUnits: UnitStats[]
  favoriteTraits: TraitStats[]
  favoriteItems: ItemStats[]
  favoriteComps: CompStats[]
  threeStarUnits: ThreeStarUnitStats[]
  recentMatches: RecentMatchSummary[]
}

export interface RankSummary {
  queueType: 'RANKED_TFT' | 'RANKED_TFT_DOUBLE_UP'
  tier: string
  division: string
  lp: number
  wins: number
  losses: number
  winRate: number
  emblemUrl: string
  unranked: boolean
  hotStreak: boolean
}

export interface DoubleUpDetails {
  totalGames: number
  totalHoursPlayed: number
  averageTeamPlacement: number // 1.0 - 4.0
  firstPlaceTeamCount: number
  firstPlaceTeamRate: number
  top2TeamCount: number
  top2TeamRate: number
  teamPlacementDistribution: number[] // [1st, 2nd, 3rd, 4th]
  partners: DuoPartnerStats[]
}

export interface DuoPartnerStats {
  puuid: string
  name: string
  gamesPlayed: number
  averageTeamPlacement: number
  firstPlaceCount: number
  top2Count: number
  firstPlaceRate: number
  top2Rate: number
}

export interface UnitStats {
  unitId: string
  name: string
  iconUrl: string
  splashUrl: string
  cost: number
  setNumber: number
  timesPlayed: number
  averagePlacement: number
  top4Rate: number
  winRate: number
  threeStarCount: number
  favoriteItem?: {
    itemId: string
    name: string
    iconUrl: string
  }
}

export interface ThreeStarUnitStats {
  unitId: string
  name: string
  iconUrl: string
  splashUrl: string
  cost: number
  count: number
  averagePlacement: number
}

export interface TraitStats {
  traitId: string
  name: string
  iconUrl: string
  timesPlayed: number
  averagePlacement: number
  prismaticCount: number
  goldPlusCount: number
}

export interface ItemStats {
  itemId: string
  name: string
  iconUrl: string
  timesUsed: number
  averagePlacement: number
  top4Rate: number
}

export interface CompStats {
  name: string
  traits: {
    traitId: string
    name: string
    iconUrl: string
    style: number
  }[]
  coreUnits: {
    unitId: string
    name: string
    iconUrl: string
    cost: number
  }[]
  gamesPlayed: number
  averagePlacement: number
  top4Rate: number
  winRate: number
}

export interface RecentMatchSummary {
  matchId: string
  date: string
  setNumber: number
  queueType: 'standard' | 'double_up' | 'hyper_roll' | 'other'
  placement: number
  teamPlacement?: number
  level: number
  gameLengthMinutes: number
  partnerName?: string
  topTrait?: string
  carryUnit?: {
    name: string
    iconUrl: string
    tier: number
  }
}

export interface PlayerPersona {
  title: string
  tagline: string
  badge: string
}

export interface Achievement {
  id: string
  title: string
  description: string
  metric: string
  rarity: 'common' | 'rare' | 'epic' | 'legendary'
}

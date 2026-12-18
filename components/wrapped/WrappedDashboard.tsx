'use client'

import { useState } from 'react'
import type { YearlyStats, ModeStats, RankSummary } from '@/types/stats'
import ShareCard from './ShareCard'
import SafeImage from './SafeImage'

type ModeTab = 'all' | 'solo' | 'doubleUp'

interface WrappedDashboardProps {
  stats: YearlyStats
  scope: 'year' | 'all'
  selectedSet: number | 'all'
  syncing: boolean
  autoSync: boolean
  cooldownSec: number
  onScopeChange: (scope: 'year' | 'all') => void
  onSetChange: (set: number | 'all') => void
  onSyncMore: () => void
  onToggleAutoSync: () => void
  onPlayStory: () => void
}

function costBorder(cost: number): string {
  switch (cost) {
    case 5:
      return 'border-amber-400 shadow-amber-500/20'
    case 4:
      return 'border-fuchsia-400 shadow-fuchsia-500/20'
    case 3:
      return 'border-sky-400 shadow-sky-500/20'
    case 2:
      return 'border-emerald-400 shadow-emerald-500/20'
    default:
      return 'border-slate-400/60'
  }
}

function placementColor(placement: number): string {
  if (placement === 1) return 'bg-amber-400 text-slate-950'
  if (placement <= 4) return 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
  return 'bg-white/5 text-gray-400 border border-white/10'
}

function barColor(index: number): string {
  if (index === 0) return 'from-amber-400 to-yellow-300'
  if (index <= 3) return 'from-cyan-400 to-sky-400'
  return 'from-slate-500 to-slate-600'
}

function rarityBadge(rarity: string): string {
  switch (rarity) {
    case 'legendary':
      return 'border-amber-400/40 bg-amber-400/10 text-amber-300'
    case 'epic':
      return 'border-purple-400/40 bg-purple-400/10 text-purple-300'
    case 'rare':
      return 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300'
    default:
      return 'border-white/15 bg-white/5 text-gray-300'
  }
}

function RankCard({
  title,
  accent,
  rank,
}: {
  title: string
  accent: string
  rank: RankSummary
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-3xl border ${accent} bg-gradient-to-br from-white/[0.07] to-white/[0.02] p-6 sm:p-8`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="relative h-28 w-28 shrink-0">
          <SafeImage
            src={rank.emblemUrl}
            alt={rank.tier}
            className="h-full w-full object-contain drop-shadow-2xl rounded-2xl"
          />
        </div>
        <div className="flex-1 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="text-xs font-bold uppercase tracking-widest text-gray-400">
              {title}
            </span>
            {rank.hotStreak && (
              <span className="rounded-full bg-orange-500/20 border border-orange-400/40 px-2.5 py-0.5 text-[11px] font-bold text-orange-300">
                HOT STREAK
              </span>
            )}
          </div>
          <p className="mt-1 text-3xl font-black text-white">
            {rank.unranked ? 'UNRANKED' : `${rank.tier} ${rank.division}`}
          </p>
          {!rank.unranked ? (
            <>
              <p className="mt-1 text-lg font-bold text-amber-300">{rank.lp} LP</p>
              <div className="mt-3 space-y-1.5">
                <div className="flex justify-between text-xs text-gray-300">
                  <span>
                    {rank.wins}W – {rank.losses}L
                  </span>
                  <span className="font-bold text-white">{rank.winRate}% Win Rate</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400"
                    style={{ width: `${Math.min(100, rank.winRate)}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-gray-400">No ranked placements recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function WrappedDashboard({
  stats,
  scope,
  selectedSet,
  syncing,
  autoSync,
  cooldownSec,
  onScopeChange,
  onSetChange,
  onSyncMore,
  onToggleAutoSync,
  onPlayStory,
}: WrappedDashboardProps) {
  const [mode, setMode] = useState<ModeTab>('all')
  const active: ModeStats = stats.modes[mode]
  const isDoubleUpTab = mode === 'doubleUp'
  const hasDoubleUp = stats.doubleUpDetails.totalGames > 0

  const maxPlacementCount = Math.max(1, ...active.placementDistribution)
  const maxTeamPlacementCount = Math.max(1, ...stats.doubleUpDetails.teamPlacementDistribution)

  const syncPct =
    stats.syncStatus.totalAvailable > 0
      ? Math.round((stats.syncStatus.cachedCount / stats.syncStatus.totalAvailable) * 100)
      : 100

  return (
    <main className="min-h-screen bg-[#070b14] text-white pb-24">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[32rem] w-[32rem] rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute top-1/3 -right-32 h-[32rem] w-[32rem] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-[28rem] w-[28rem] rounded-full bg-indigo-500/10 blur-3xl" />
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
        {/* Hero Header */}
        <header className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-white/[0.08] via-white/[0.03] to-transparent p-6 sm:p-8 backdrop-blur-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="relative">
                <SafeImage
                  src={stats.summoner.profileIconUrl}
                  alt={stats.summoner.name}
                  className="h-20 w-20 rounded-2xl border-2 border-amber-400/70 object-cover shadow-xl"
                />
                {stats.summoner.level > 0 && (
                  <span className="absolute -bottom-2 -right-2 rounded-lg bg-[#0d1324] border border-amber-400/50 px-2 py-0.5 text-xs font-bold text-amber-300">
                    Lv.{stats.summoner.level}
                  </span>
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                    {scope === 'all' ? 'All-Time TFT Career' : `Year in TFT ${stats.year}`}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold uppercase text-gray-300">
                    {stats.summoner.region.toUpperCase()}
                  </span>
                  <span className="rounded-full bg-cyan-400/15 border border-cyan-400/30 px-2.5 py-0.5 text-xs font-bold text-cyan-300">
                    {stats.playstyle.persona.badge} · {stats.playstyle.persona.title}
                  </span>
                </div>
                <h1 className="mt-2 text-3xl sm:text-5xl font-black tracking-tight text-white">
                  {stats.summoner.name}
                </h1>
                <p className="mt-1 text-sm text-gray-400">{stats.playstyle.persona.tagline}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={onPlayStory}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 px-5 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/15 hover:brightness-110 transition"
              >
                ▶ Play Wrapped Story
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-gray-200 hover:bg-white/10 transition"
              >
                Search Another
              </a>
            </div>
          </div>

          {/* Controls: Scope + Set Filter + Mode Filter */}
          <div className="mt-7 space-y-4 border-t border-white/10 pt-5">
            {/* Row 1: Timeframe Scope & Set Pills */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Timeframe Scope */}
              <div className="inline-flex rounded-xl border border-white/15 bg-black/30 p-1">
                <button
                  onClick={() => onScopeChange('year')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition ${
                    scope === 'year'
                      ? 'bg-white text-slate-950 shadow'
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  This Year ({stats.year})
                </button>
                <button
                  onClick={() => onScopeChange('all')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-bold transition ${
                    scope === 'all'
                      ? 'bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 shadow'
                      : 'text-gray-300 hover:text-white'
                  }`}
                >
                  All Sets Ever
                </button>
              </div>

              {/* Set Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => onSetChange('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    selectedSet === 'all'
                      ? 'bg-indigo-400 text-slate-950'
                      : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                  }`}
                >
                  All Sets ({stats.syncStatus.cachedCount})
                </button>
                {stats.setBreakdown.map((s) => (
                  <button
                    key={s.setNumber}
                    onClick={() => onSetChange(s.setNumber)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      selectedSet === s.setNumber
                        ? 'bg-indigo-400 text-slate-950'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                    }`}
                  >
                    Set {s.setNumber} ({s.totalGames})
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Queue Mode Filter Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'All Modes', count: stats.modes.all.totalGames },
                  { id: 'solo', label: 'Solo / Standard', count: stats.modes.solo.totalGames },
                  { id: 'doubleUp', label: 'Double Up', count: stats.modes.doubleUp.totalGames },
                ] as const
              ).map((tab) => {
                const isSelected = mode === tab.id
                const disabled = tab.count === 0
                return (
                  <button
                    key={tab.id}
                    onClick={() => !disabled && setMode(tab.id)}
                    disabled={disabled}
                    className={`rounded-xl px-4 py-2 text-sm font-bold transition flex items-center gap-2 ${
                      isSelected
                        ? tab.id === 'doubleUp'
                          ? 'bg-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20'
                          : 'bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10 border border-white/10'
                    } ${disabled ? 'opacity-35 cursor-not-allowed' : ''}`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-xs ${
                        isSelected ? 'bg-black/20 text-slate-950' : 'bg-white/10 text-gray-300'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Progressive History Sync Bar */}
          {stats.syncStatus.remainingCount > 0 && (
            <div className="mt-5 rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-indigo-200">
                    Loaded {stats.syncStatus.cachedCount} / {stats.syncStatus.totalAvailable} matches
                    across {stats.setBreakdown.length} {stats.setBreakdown.length === 1 ? 'set' : 'sets'} ({syncPct}%)
                  </span>
                  {stats.syncStatus.rateLimited && (
                    <span className="text-amber-300 font-semibold">
                      Riot rate limit pause{cooldownSec > 0 ? ` (${cooldownSec}s)` : ''}
                    </span>
                  )}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-400 via-cyan-400 to-amber-400 transition-all duration-500"
                    style={{ width: `${syncPct}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={onSyncMore}
                  disabled={syncing}
                  className="rounded-xl bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50 transition"
                >
                  {syncing ? 'Syncing...' : 'Sync +40'}
                </button>
                <button
                  onClick={onToggleAutoSync}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    autoSync
                      ? 'bg-rose-500 text-white hover:bg-rose-600'
                      : 'bg-indigo-400 text-slate-950 hover:brightness-110'
                  }`}
                >
                  {autoSync
                    ? cooldownSec > 0
                      ? `Stop (${cooldownSec}s)`
                      : 'Stop Auto-Sync'
                    : 'Auto-Sync All'}
                </button>
              </div>
            </div>
          )}
        </header>

        {/* KPI Strip */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <KpiCard
            label="Games Played"
            value={active.totalGames}
            sub={`${active.totalHoursPlayed} hrs · ${active.averageGameLength}m avg`}
          />
          <KpiCard
            label={isDoubleUpTab ? 'Avg Team Finish' : 'Avg Placement'}
            value={
              isDoubleUpTab
                ? `#${stats.doubleUpDetails.averageTeamPlacement.toFixed(1)}`
                : active.averagePlacement.toFixed(1)
            }
            sub={isDoubleUpTab ? 'out of 4 teams' : 'out of 8 players'}
            accent="text-amber-300"
          />
          <KpiCard
            label={isDoubleUpTab ? 'Top 2 Team' : 'Top 4 Rate'}
            value={`${isDoubleUpTab ? stats.doubleUpDetails.top2TeamRate : active.top4Rate}%`}
            sub={isDoubleUpTab ? `${stats.doubleUpDetails.top2TeamCount} wins` : 'LP gain rate'}
            accent="text-cyan-300"
          />
          <KpiCard
            label={isDoubleUpTab ? '1st Place Team' : '1st Place Rate'}
            value={`${isDoubleUpTab ? stats.doubleUpDetails.firstPlaceTeamRate : active.winRate}%`}
            sub={
              isDoubleUpTab
                ? `${stats.doubleUpDetails.firstPlaceTeamCount} crowns`
                : `${active.placementDistribution[0]} crowns`
            }
            accent="text-yellow-300"
          />
          <KpiCard
            label="Avg Final Level"
            value={active.averageLevel.toFixed(1)}
            sub={`Lv.9+ in ${active.level9PlusRate}%`}
            accent="text-purple-300"
          />
          <KpiCard
            label="Best Top 4 Streak"
            value={`${active.longestTop4Streak}`}
            sub={`Win streak: ${active.longestWinStreak}`}
            accent="text-emerald-300"
          />
        </section>

        {/* Set-by-Set Performance Breakdown */}
        {stats.setBreakdown.length > 1 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                  Performance by Set
                </h2>
                <p className="text-sm text-gray-400">
                  Click any set to filter all stats to that set.
                </p>
              </div>
              {selectedSet !== 'all' && (
                <button
                  onClick={() => onSetChange('all')}
                  className="text-xs font-bold text-indigo-300 hover:text-indigo-200"
                >
                  Show All Sets →
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {stats.setBreakdown.map((s) => {
                const isSelected = selectedSet === s.setNumber
                return (
                  <button
                    key={s.setNumber}
                    onClick={() => onSetChange(isSelected ? 'all' : s.setNumber)}
                    className={`text-left rounded-2xl border p-5 transition ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-500/15 shadow-lg shadow-indigo-500/15'
                        : 'border-white/10 bg-white/[0.04] hover:border-indigo-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-black text-white">Set {s.setNumber}</span>
                      <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-xs font-bold text-gray-200">
                        {s.totalGames} games
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-gray-400">
                      {s.soloGames} Solo · {s.doubleUpGames} Double Up
                    </p>

                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-black/25 py-2">
                        <p className="text-lg font-black text-amber-300">
                          {s.averagePlacement.toFixed(1)}
                        </p>
                        <p className="text-[10px] uppercase text-gray-400">Avg</p>
                      </div>
                      <div className="rounded-xl bg-black/25 py-2">
                        <p className="text-lg font-black text-cyan-300">{s.top4Rate}%</p>
                        <p className="text-[10px] uppercase text-gray-400">Top 4</p>
                      </div>
                      <div className="rounded-xl bg-black/25 py-2">
                        <p className="text-lg font-black text-yellow-300">{s.winRate}%</p>
                        <p className="text-[10px] uppercase text-gray-400">Win</p>
                      </div>
                    </div>

                    {(s.topChampion || s.topTrait) && (
                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                        {s.topChampion && (
                          <div className="flex items-center gap-2 min-w-0">
                            <SafeImage
                              src={s.topChampion.iconUrl}
                              alt={s.topChampion.name}
                              className="h-7 w-7 rounded-lg object-cover border border-white/20 shrink-0"
                            />
                            <span className="truncate font-semibold text-gray-200">
                              {s.topChampion.name}
                            </span>
                          </div>
                        )}
                        {s.topTrait && (
                          <span className="truncate text-gray-400">{s.topTrait.name}</span>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {/* Ranked Arena (Solo + Double Up) */}
        <section className="space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Ranked Standing</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <RankCard
              title="Ranked TFT (Solo)"
              accent="border-amber-400/25"
              rank={stats.ranked.solo}
            />
            <RankCard
              title="Ranked Double Up"
              accent="border-cyan-400/25"
              rank={stats.ranked.doubleUp}
            />
          </div>
        </section>

        {/* Double Up Command Center */}
        {hasDoubleUp && (mode === 'all' || mode === 'doubleUp') && (
          <section className="rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/[0.08] via-white/[0.03] to-transparent p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                  Double Up Analytics
                </span>
                <h2 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
                  Double Up &amp; Duo Partners
                </h2>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                <span className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 font-bold text-cyan-200">
                  {stats.doubleUpDetails.totalGames} Games
                </span>
                <span className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 font-bold text-amber-200">
                  {stats.doubleUpDetails.firstPlaceTeamRate}% 1st Place Team
                </span>
                <span className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 font-bold text-emerald-200">
                  {stats.doubleUpDetails.top2TeamRate}% Top 2 Team
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Team Placement Distribution */}
              <div className="rounded-2xl border border-white/10 bg-[#0b1020]/80 p-5 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-gray-300">
                  Team Finish Breakdown
                </h3>
                <div className="space-y-3">
                  {['1st Team', '2nd Team', '3rd Team', '4th Team'].map((label, idx) => {
                    const count = stats.doubleUpDetails.teamPlacementDistribution[idx] || 0
                    const pct =
                      stats.doubleUpDetails.totalGames > 0
                        ? Math.round((count / stats.doubleUpDetails.totalGames) * 100)
                        : 0
                    const widthPct = Math.round((count / maxTeamPlacementCount) * 100)
                    return (
                      <div key={label} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span
                            className={
                              idx === 0
                                ? 'text-amber-300'
                                : idx === 1
                                ? 'text-cyan-300'
                                : 'text-gray-400'
                            }
                          >
                            {label}
                          </span>
                          <span className="text-gray-300">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              idx === 0
                                ? 'bg-amber-400'
                                : idx === 1
                                ? 'bg-cyan-400'
                                : 'bg-slate-500'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Duo Partners Leaderboard */}
              <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#0b1020]/80 p-5 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-gray-300">
                  Duo Partners ({stats.doubleUpDetails.partners.length})
                </h3>
                {stats.doubleUpDetails.partners.length === 0 ? (
                  <p className="text-sm text-gray-400">
                    No partner metadata found in Double Up games.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stats.doubleUpDetails.partners.slice(0, 6).map((partner, idx) => (
                      <div
                        key={partner.puuid}
                        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 hover:border-cyan-400/40 transition"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-black ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/10 text-gray-300'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div>
                            <p className="font-bold text-white">{partner.name}</p>
                            <p className="text-xs text-gray-400">
                              {partner.gamesPlayed}{' '}
                              {partner.gamesPlayed === 1 ? 'game' : 'games'} together
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 text-xs sm:text-sm">
                          <div className="text-center">
                            <p className="font-black text-amber-300">
                              #{partner.averageTeamPlacement.toFixed(1)}
                            </p>
                            <p className="text-[11px] text-gray-400">Avg Team</p>
                          </div>
                          <div className="text-center">
                            <p className="font-black text-yellow-300">{partner.firstPlaceCount}</p>
                            <p className="text-[11px] text-gray-400">1st Place</p>
                          </div>
                          <div className="text-center">
                            <p className="font-black text-cyan-300">{partner.top2Rate}%</p>
                            <p className="text-[11px] text-gray-400">Top 2</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Placement Distribution Chart */}
        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-extrabold text-white">Placement Distribution</h2>
              <p className="text-sm text-gray-400">
                Breakdown across 1st–8th place ({active.totalGames} matches)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-gray-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> 1st
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" /> Top 4
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" /> Bot 4
              </span>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-2 sm:gap-4 items-end h-44 pt-4">
            {active.placementDistribution.map((count, idx) => {
              const heightPct =
                count > 0 ? Math.max(10, Math.round((count / maxPlacementCount) * 100)) : 4
              return (
                <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-xs font-bold text-gray-300">{count}</span>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-xl bg-gradient-to-t ${barColor(idx)} transition-all duration-500`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-gray-400">#{idx + 1}</span>
                </div>
              )
            })}
          </div>
        </section>

        {/* Top Compositions */}
        {active.favoriteComps.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Top Compositions</h2>
            <div className="grid grid-cols-1 gap-4">
              {active.favoriteComps.map((comp, idx) => (
                <div
                  key={`${comp.name}-${idx}`}
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 hover:border-amber-400/35 transition"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-extrabold text-white">{comp.name}</span>
                      {comp.traits.map((t) => (
                        <span
                          key={t.traitId}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-gray-200"
                        >
                          <SafeImage
                            src={t.iconUrl}
                            alt={t.name}
                            className="h-3.5 w-3.5 object-contain rounded"
                          />
                          {t.name}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {comp.coreUnits.map((u) => (
                        <div
                          key={u.unitId}
                          className="flex items-center gap-1.5 rounded-lg bg-black/30 pr-2.5 border border-white/10"
                        >
                          <SafeImage
                            src={u.iconUrl}
                            alt={u.name}
                            className={`h-9 w-9 rounded-lg border-2 object-cover ${costBorder(u.cost)}`}
                          />
                          <span className="text-xs font-medium text-gray-200">{u.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0 border-t lg:border-t-0 border-white/10 pt-3 lg:pt-0">
                    <div className="text-center">
                      <p className="text-xl font-black text-white">{comp.gamesPlayed}</p>
                      <p className="text-[11px] uppercase text-gray-400">Games</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xl font-black text-amber-300">
                        {comp.averagePlacement.toFixed(1)}
                      </p>
                      <p className="text-[11px] uppercase text-gray-400">Avg</p>
                    </div>
                    <div className="text-center">
                      <p className="text-xl font-black text-cyan-300">{comp.top4Rate}%</p>
                      <p className="text-[11px] uppercase text-gray-400">Top 4</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Favorite Champions */}
        {active.favoriteUnits.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">Favorite Champions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {active.favoriteUnits.map((unit) => (
                <div
                  key={unit.unitId}
                  className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-4 hover:border-amber-400/40 transition"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="relative shrink-0">
                      <SafeImage
                        src={unit.iconUrl}
                        alt={unit.name}
                        className={`h-16 w-16 rounded-xl border-2 object-cover shadow-lg ${costBorder(unit.cost)}`}
                      />
                      <span className="absolute -top-1.5 -left-1.5 rounded-md bg-[#0b1020] border border-white/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                        S{unit.setNumber}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg font-extrabold text-white">{unit.name}</p>
                      <p className="text-xs text-gray-400">
                        {unit.timesPlayed} games · Top 4: {unit.top4Rate}%
                      </p>
                      <p className="mt-1 text-sm font-bold text-amber-300">
                        Avg #{unit.averagePlacement.toFixed(1)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                    {unit.favoriteItem ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <SafeImage
                          src={unit.favoriteItem.iconUrl}
                          alt={unit.favoriteItem.name}
                          className="h-6 w-6 rounded-md border border-white/20 shrink-0"
                        />
                        <span className="truncate text-xs text-gray-300">
                          {unit.favoriteItem.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-500">No items</span>
                    )}
                    {unit.threeStarCount > 0 && (
                      <span className="shrink-0 rounded-full bg-yellow-400/20 px-2 py-0.5 text-[11px] font-bold text-yellow-300">
                        ★★★ ×{unit.threeStarCount}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Traits & Items Side-by-Side */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
            <h2 className="text-2xl font-extrabold text-white">Top Traits</h2>
            <div className="space-y-2.5">
              {active.favoriteTraits.map((trait) => (
                <div
                  key={trait.traitId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 p-2">
                      <SafeImage
                        src={trait.iconUrl}
                        alt={trait.name}
                        className="h-full w-full object-contain rounded"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-bold text-white">{trait.name}</p>
                        {trait.prismaticCount > 0 && (
                          <span className="rounded-full bg-fuchsia-400/20 px-2 py-0.5 text-[10px] font-bold text-fuchsia-300">
                            Prismatic ×{trait.prismaticCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400">{trait.timesPlayed} games active</p>
                    </div>
                  </div>
                  <span className="text-sm font-black text-amber-300">
                    Avg #{trait.averagePlacement.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
            <h2 className="text-2xl font-extrabold text-white">Top Items</h2>
            <div className="space-y-2.5">
              {active.favoriteItems.map((item) => (
                <div
                  key={item.itemId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={item.iconUrl}
                      alt={item.name}
                      className="h-10 w-10 shrink-0 rounded-xl border border-white/20 object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">{item.name}</p>
                      <p className="text-xs text-gray-400">
                        {item.timesUsed} crafts · {item.top4Rate}% Top 4
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-black text-cyan-300">
                    Avg #{item.averagePlacement.toFixed(1)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Star Hall of Fame + Tactician + Achievements */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-6">
            {stats.playstyle.favoriteLittleLegend && (
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
                <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
                  Favorite Tactician
                </p>
                <div className="mt-4 flex items-center gap-4">
                  <SafeImage
                    src={stats.playstyle.favoriteLittleLegend.iconUrl}
                    alt={stats.playstyle.favoriteLittleLegend.name}
                    className="h-16 w-16 rounded-2xl border-2 border-amber-400/50 object-cover"
                  />
                  <div>
                    <p className="text-lg font-extrabold text-white">
                      {stats.playstyle.favoriteLittleLegend.name}
                    </p>
                    <p className="text-xs text-amber-300 font-semibold">
                      Used in {stats.playstyle.favoriteLittleLegend.timesUsed} games
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-yellow-300">
                ★★★ 3-Star Hall of Fame
              </p>
              {active.threeStarUnits.length === 0 ? (
                <p className="text-sm text-gray-400">No 3-star champions hit in this view yet.</p>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {active.threeStarUnits.map((u) => (
                    <div
                      key={u.unitId}
                      className="flex items-center gap-2 rounded-xl border border-yellow-400/30 bg-yellow-400/5 pr-3"
                    >
                      <SafeImage
                        src={u.iconUrl}
                        alt={u.name}
                        className={`h-11 w-11 rounded-xl border-2 object-cover ${costBorder(u.cost)}`}
                      />
                      <div>
                        <p className="text-xs font-bold text-white">{u.name}</p>
                        <p className="text-[11px] text-yellow-300">
                          ×{u.count} · Avg #{u.averagePlacement.toFixed(1)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-3xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
            <h2 className="text-2xl font-extrabold text-white">Season Achievements</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {stats.achievements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-white">{a.title}</h3>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${rarityBadge(a.rarity)}`}
                    >
                      {a.metric}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 leading-relaxed">{a.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Recent Matches */}
        {active.recentMatches.length > 0 && (
          <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 space-y-4">
            <h2 className="text-2xl font-extrabold text-white">Recent Matches</h2>
            <div className="space-y-2">
              {active.recentMatches.map((m) => (
                <div
                  key={m.matchId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-9 w-11 items-center justify-center rounded-lg font-black ${placementColor(m.placement)}`}
                    >
                      {m.queueType === 'double_up' && m.teamPlacement
                        ? `T#${m.teamPlacement}`
                        : `#${m.placement}`}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                            m.queueType === 'double_up'
                              ? 'bg-cyan-400/20 text-cyan-300'
                              : 'bg-amber-400/15 text-amber-300'
                          }`}
                        >
                          {m.queueType === 'double_up' ? 'Double Up' : 'Solo'}
                        </span>
                        <span className="rounded-md bg-indigo-400/15 px-2 py-0.5 text-[11px] font-bold text-indigo-300">
                          Set {m.setNumber}
                        </span>
                        {m.partnerName && (
                          <span className="text-xs text-cyan-200">
                            with <span className="font-bold">{m.partnerName}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-gray-400">
                        Lv.{m.level} · {m.gameLengthMinutes}m
                        {m.topTrait ? ` · ${m.topTrait}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {m.carryUnit && (
                      <div className="flex items-center gap-2">
                        <SafeImage
                          src={m.carryUnit.iconUrl}
                          alt={m.carryUnit.name}
                          className="h-8 w-8 rounded-lg border border-white/20 object-cover"
                        />
                        <span className="text-xs font-medium text-gray-300">
                          {m.carryUnit.name}
                        </span>
                      </div>
                    )}
                    <span className="text-xs text-gray-500">
                      {new Date(m.date).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Share Card */}
        <ShareCard stats={stats} />
      </div>
    </main>
  )
}

function KpiCard({
  label,
  value,
  sub,
  accent = 'text-white',
}: {
  label: string
  value: string | number
  sub: string
  accent?: string
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 flex flex-col justify-between">
      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">{label}</p>
      <p className={`mt-2 text-3xl font-black ${accent}`}>{value}</p>
      <p className="mt-1 text-xs text-gray-400">{sub}</p>
    </div>
  )
}

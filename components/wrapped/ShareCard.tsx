'use client'

import { useRef, useState } from 'react'
import html2canvas from 'html2canvas'
import type { YearlyStats } from '@/types/stats'

export default function ShareCard({ stats }: { stats: YearlyStats }) {
  const cardRef = useRef<HTMLDivElement>(null)
  const [downloading, setDownloading] = useState(false)

  const all = stats.modes.all
  const topChamp = all.favoriteUnits[0]
  const topPartner = stats.doubleUpDetails.partners[0]

  const handleDownload = async () => {
    if (!cardRef.current) return
    try {
      setDownloading(true)
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: '#090d1a',
        scale: 2,
        useCORS: true,
        logging: false,
      })
      const link = document.createElement('a')
      link.download = `year-in-tft-${stats.year}-${stats.summoner.name.replace('#', '-')}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
    } catch (err) {
      console.error('Failed to export share card:', err)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold text-white">Share Your {stats.year} Card</h2>
          <p className="text-sm text-gray-400 mt-1">
            Download a clean summary card of your Solo &amp; Double Up season.
          </p>
        </div>
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold hover:brightness-110 transition-all disabled:opacity-50"
        >
          {downloading ? 'Generating PNG...' : 'Download PNG Card'}
        </button>
      </div>

      <div
        ref={cardRef}
        className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0e1528] via-[#131b35] to-[#0b1020] p-8 shadow-2xl"
      >
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan-400/15 blur-3xl" />

        <div className="relative flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
            <div className="flex items-center gap-4">
              <img
                src={stats.summoner.profileIconUrl}
                alt={stats.summoner.name}
                className="h-16 w-16 rounded-2xl border-2 border-amber-400/60 object-cover"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                    Year in TFT {stats.year}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold uppercase text-gray-300">
                    {stats.summoner.region.toUpperCase()}
                  </span>
                </div>
                <h3 className="mt-1 text-2xl sm:text-3xl font-extrabold text-white">
                  {stats.summoner.name}
                </h3>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs uppercase tracking-widest text-cyan-300 font-semibold">
                {stats.playstyle.persona.badge}
              </p>
              <p className="text-xl font-bold text-white">{stats.playstyle.persona.title}</p>
            </div>
          </div>

          {/* Core Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-gray-400">Games</p>
              <p className="mt-1 text-3xl font-extrabold text-white">{all.totalGames}</p>
              <p className="text-xs text-gray-400">{all.totalHoursPlayed} hrs</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-gray-400">Avg Place</p>
              <p className="mt-1 text-3xl font-extrabold text-amber-300">{all.averagePlacement.toFixed(1)}</p>
              <p className="text-xs text-gray-400">Top 4: {all.top4Rate}%</p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-gray-400">Solo Rank</p>
              <p className="mt-1 text-lg font-extrabold text-white">
                {stats.ranked.solo.unranked
                  ? 'Unranked'
                  : `${stats.ranked.solo.tier} ${stats.ranked.solo.division}`}
              </p>
              <p className="text-xs text-gray-400">
                {stats.ranked.solo.unranked
                  ? 'No ranked games'
                  : `${stats.ranked.solo.lp} LP · ${stats.ranked.solo.wins}W-${stats.ranked.solo.losses}L`}
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <p className="text-xs uppercase tracking-wider text-gray-400">Double Up</p>
              <p className="mt-1 text-lg font-extrabold text-cyan-300">
                {stats.ranked.doubleUp.unranked
                  ? 'Unranked'
                  : `${stats.ranked.doubleUp.tier} ${stats.ranked.doubleUp.division}`}
              </p>
              <p className="text-xs text-gray-400">
                {stats.ranked.doubleUp.unranked
                  ? `${stats.doubleUpDetails.totalGames} games`
                  : `${stats.ranked.doubleUp.lp} LP · ${stats.ranked.doubleUp.wins}W-${stats.ranked.doubleUp.losses}L`}
              </p>
            </div>
          </div>

          {/* Bottom Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {topChamp && (
              <div className="flex items-center gap-4 rounded-2xl bg-white/5 border border-white/10 p-4">
                <img
                  src={topChamp.iconUrl}
                  alt={topChamp.name}
                  className="h-14 w-14 rounded-xl object-cover border border-amber-400/50"
                />
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-400">Signature Carry</p>
                  <p className="text-lg font-bold text-white">{topChamp.name}</p>
                  <p className="text-xs text-amber-300">
                    {topChamp.timesPlayed} games · Avg {topChamp.averagePlacement.toFixed(1)}
                  </p>
                </div>
              </div>
            )}
            {topPartner ? (
              <div className="flex items-center justify-between rounded-2xl bg-white/5 border border-white/10 p-4">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-400">Top Double Up Partner</p>
                  <p className="text-lg font-bold text-cyan-300">{topPartner.name}</p>
                  <p className="text-xs text-gray-300">
                    {topPartner.gamesPlayed} games · {topPartner.top2Rate}% Top 2 Team
                  </p>
                </div>
                <span className="rounded-xl bg-cyan-400/15 px-3 py-1.5 text-sm font-bold text-cyan-300">
                  Avg #{topPartner.averageTeamPlacement.toFixed(1)}
                </span>
              </div>
            ) : (
              all.favoriteTraits[0] && (
                <div className="flex items-center gap-4 rounded-2xl bg-white/5 border border-white/10 p-4">
                  <img
                    src={all.favoriteTraits[0].iconUrl}
                    alt={all.favoriteTraits[0].name}
                    className="h-12 w-12 rounded-xl bg-white/10 p-2 object-contain"
                  />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-400">Favorite Trait</p>
                    <p className="text-lg font-bold text-white">{all.favoriteTraits[0].name}</p>
                    <p className="text-xs text-cyan-300">
                      {all.favoriteTraits[0].timesPlayed} games · Avg {all.favoriteTraits[0].averagePlacement.toFixed(1)}
                    </p>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

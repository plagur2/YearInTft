'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { YearlyStats } from '@/types/stats'

interface WrappedStoryProps {
  stats: YearlyStats
  onExit: () => void
}

export default function WrappedStory({ stats, onExit }: WrappedStoryProps) {
  const all = stats.modes.all
  const hasDoubleUp = stats.doubleUpDetails.totalGames > 0
  const topChamp = all.favoriteUnits[0]
  const topComp = all.favoriteComps[0]
  const topPartner = stats.doubleUpDetails.partners[0]

  const slideIds = [
    'intro',
    'ranks',
    ...(hasDoubleUp ? ['doubleup'] : []),
    ...(topChamp ? ['carry'] : []),
    ...(topComp ? ['comp'] : []),
    'persona',
  ]

  const [index, setIndex] = useState(0)

  const next = useCallback(() => {
    setIndex((prev) => (prev < slideIds.length - 1 ? prev + 1 : prev))
  }, [slideIds.length])

  const prev = useCallback(() => {
    setIndex((prev) => (prev > 0 ? prev - 1 : prev))
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        if (index === slideIds.length - 1) onExit()
        else next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        prev()
      } else if (e.key === 'Escape') {
        onExit()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [index, slideIds.length, next, prev, onExit])

  const currentSlide = slideIds[index]

  const soloPct =
    all.totalGames > 0
      ? Math.round((stats.modes.solo.totalGames / all.totalGames) * 100)
      : 0
  const duPct = 100 - soloPct

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#060913] text-white overflow-hidden">
      {/* Ambient background */}
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-amber-500/15 blur-3xl" />
        <div className="absolute bottom-0 right-1/4 h-96 w-96 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/15 blur-3xl" />
      </div>

      {/* Top progress bar & controls */}
      <div className="relative z-10 mx-auto w-full max-w-3xl px-6 pt-6">
        <div className="flex gap-2">
          {slideIds.map((id, i) => (
            <button
              key={id}
              onClick={() => setIndex(i)}
              aria-label={`Slide ${i + 1}`}
              className="h-1.5 flex-1 rounded-full bg-white/15 overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  i <= index
                    ? 'w-full bg-gradient-to-r from-amber-400 to-cyan-400'
                    : 'w-0'
                }`}
              />
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-gray-400">
          <span>
            {stats.summoner.name} · Year in TFT {stats.year}
          </span>
          <button
            onClick={onExit}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-gray-200 hover:bg-white/15 transition"
          >
            Skip to Full Dashboard
          </button>
        </div>
      </div>

      {/* Slide Content */}
      <div className="relative z-10 flex flex-1 items-center justify-center px-6 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.98 }}
            transition={{ duration: 0.35 }}
            className="w-full max-w-2xl"
          >
            {currentSlide === 'intro' && (
              <div className="text-center space-y-8">
                <div className="flex justify-center">
                  <img
                    src={stats.summoner.profileIconUrl}
                    alt={stats.summoner.name}
                    className="h-24 w-24 rounded-3xl border-2 border-amber-400 shadow-2xl shadow-amber-500/20"
                  />
                </div>
                <div className="space-y-3">
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-amber-300">
                    Your {stats.year} TFT Wrapped
                  </p>
                  <h1 className="text-5xl sm:text-6xl font-black bg-gradient-to-r from-amber-300 via-white to-cyan-300 bg-clip-text text-transparent">
                    {stats.summoner.name}
                  </h1>
                  <p className="text-lg text-gray-300">
                    You spent{' '}
                    <span className="font-bold text-white">{all.totalHoursPlayed} hours</span> on the
                    Convergence across{' '}
                    <span className="font-bold text-amber-300">{all.totalGames} matches</span>.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                    <p className="text-3xl font-black text-amber-300">
                      {all.averagePlacement.toFixed(1)}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-gray-400">Avg Place</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                    <p className="text-3xl font-black text-cyan-300">{all.top4Rate}%</p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-gray-400">Top 4 Rate</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                    <p className="text-3xl font-black text-emerald-300">{all.longestTop4Streak}</p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-gray-400">Best Streak</p>
                  </div>
                </div>

                {hasDoubleUp && (
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-left">
                    <div className="flex justify-between text-xs font-semibold text-gray-300 mb-2">
                      <span>Solo / Standard ({stats.modes.solo.totalGames} games)</span>
                      <span className="text-cyan-300">
                        Double Up ({stats.modes.doubleUp.totalGames} games)
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-white/10 flex">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${soloPct}%` }}
                      />
                      <div
                        className="h-full bg-cyan-400"
                        style={{ width: `${duPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'ranks' && (
              <div className="text-center space-y-8">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-cyan-300">
                    The Climb
                  </p>
                  <h2 className="mt-2 text-4xl sm:text-5xl font-black text-white">
                    Solo &amp; Double Up Ranks
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {[
                    { label: 'Ranked Solo', rank: stats.ranked.solo, accent: 'border-amber-400/30' },
                    { label: 'Ranked Double Up', rank: stats.ranked.doubleUp, accent: 'border-cyan-400/30' },
                  ].map(({ label, rank, accent }) => (
                    <div
                      key={label}
                      className={`rounded-3xl border ${accent} bg-white/5 p-6 flex flex-col items-center`}
                    >
                      <span className="text-xs font-bold uppercase tracking-widest text-gray-400">
                        {label}
                      </span>
                      <img
                        src={rank.emblemUrl}
                        alt={rank.tier}
                        className="my-4 h-32 w-32 object-contain drop-shadow-2xl"
                      />
                      <p className="text-2xl font-black text-white">
                        {rank.unranked ? 'UNRANKED' : `${rank.tier} ${rank.division}`}
                      </p>
                      {!rank.unranked && (
                        <>
                          <p className="mt-1 text-lg font-bold text-amber-300">{rank.lp} LP</p>
                          <p className="mt-2 text-sm text-gray-300">
                            {rank.wins}W – {rank.losses}L ({rank.winRate}% WR)
                          </p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentSlide === 'doubleup' && (
              <div className="text-center space-y-8">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-cyan-300">
                    Double Up Spotlight
                  </p>
                  <h2 className="mt-2 text-4xl sm:text-5xl font-black text-white">
                    Better Together
                  </h2>
                  <p className="mt-2 text-gray-300">
                    {stats.doubleUpDetails.totalGames} Double Up games · Avg Team Finish{' '}
                    <span className="font-bold text-cyan-300">
                      #{stats.doubleUpDetails.averageTeamPlacement.toFixed(1)}
                    </span>{' '}
                    of 4
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-5">
                    <p className="text-3xl font-black text-amber-300">
                      {stats.doubleUpDetails.firstPlaceTeamRate}%
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-gray-400">1st Place Team</p>
                  </div>
                  <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-5">
                    <p className="text-3xl font-black text-cyan-300">
                      {stats.doubleUpDetails.top2TeamRate}%
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-gray-400">Top 2 Team</p>
                  </div>
                  <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-5">
                    <p className="text-3xl font-black text-white">
                      {stats.doubleUpDetails.partners.length}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wider text-gray-400">
                      Duo {stats.doubleUpDetails.partners.length === 1 ? 'Partner' : 'Partners'}
                    </p>
                  </div>
                </div>

                {topPartner && (
                  <div className="rounded-3xl border border-cyan-400/30 bg-gradient-to-br from-cyan-500/15 to-indigo-500/10 p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                      Your #1 Ride-or-Die Partner
                    </p>
                    <p className="mt-2 text-3xl font-black text-white">{topPartner.name}</p>
                    <p className="mt-2 text-sm text-gray-200">
                      {topPartner.gamesPlayed} games together ·{' '}
                      <span className="font-bold text-amber-300">
                        {topPartner.firstPlaceCount} wins
                      </span>{' '}
                      · {topPartner.top2Rate}% Top 2 Team · Avg #{topPartner.averageTeamPlacement.toFixed(1)}
                    </p>
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'carry' && topChamp && (
              <div className="text-center space-y-6">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-amber-300">
                    Your Signature Carry
                  </p>
                  <h2 className="mt-2 text-4xl sm:text-5xl font-black text-white">
                    {topChamp.name}
                  </h2>
                </div>

                <div className="relative mx-auto max-w-md overflow-hidden rounded-3xl border border-amber-400/40 shadow-2xl">
                  <img
                    src={topChamp.splashUrl}
                    alt={topChamp.name}
                    className="h-56 w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060913] via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                    <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-xs font-bold text-amber-300">
                      {topChamp.cost}-Cost · Set {topChamp.setNumber}
                    </span>
                    {topChamp.threeStarCount > 0 && (
                      <span className="rounded-full bg-yellow-400/25 px-3 py-1 text-xs font-bold text-yellow-300">
                        ★★★ Hit {topChamp.threeStarCount}×
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-3xl font-black text-white">{topChamp.timesPlayed}</p>
                    <p className="text-xs uppercase text-gray-400">Games</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-3xl font-black text-amber-300">
                      {topChamp.averagePlacement.toFixed(1)}
                    </p>
                    <p className="text-xs uppercase text-gray-400">Avg Place</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-3xl font-black text-cyan-300">{topChamp.top4Rate}%</p>
                    <p className="text-xs uppercase text-gray-400">Top 4 Rate</p>
                  </div>
                </div>

                {topChamp.favoriteItem && (
                  <div className="inline-flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-3">
                    <img
                      src={topChamp.favoriteItem.iconUrl}
                      alt={topChamp.favoriteItem.name}
                      className="h-10 w-10 rounded-lg"
                    />
                    <div className="text-left">
                      <p className="text-xs uppercase text-gray-400">Best-in-Slot Item</p>
                      <p className="font-bold text-white">{topChamp.favoriteItem.name}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentSlide === 'comp' && topComp && (
              <div className="text-center space-y-8">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.25em] text-purple-300">
                    Your Go-To Board
                  </p>
                  <h2 className="mt-2 text-4xl sm:text-5xl font-black text-white">
                    {topComp.name}
                  </h2>
                  <p className="mt-2 text-gray-300">
                    Played <span className="font-bold text-white">{topComp.gamesPlayed} times</span> · Avg{' '}
                    <span className="font-bold text-amber-300">{topComp.averagePlacement.toFixed(1)}</span> ·{' '}
                    <span className="font-bold text-cyan-300">{topComp.top4Rate}% Top 4</span>
                  </p>
                </div>

                <div className="flex flex-wrap justify-center gap-3">
                  {topComp.traits.map((t) => (
                    <div
                      key={t.traitId}
                      className="flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2"
                    >
                      <img src={t.iconUrl} alt={t.name} className="h-6 w-6 object-contain" />
                      <span className="font-semibold text-white">{t.name}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap justify-center gap-4">
                  {topComp.coreUnits.map((u) => (
                    <div key={u.unitId} className="flex flex-col items-center gap-2">
                      <img
                        src={u.iconUrl}
                        alt={u.name}
                        className="h-16 w-16 rounded-2xl border-2 border-amber-400/50 object-cover"
                      />
                      <span className="text-xs font-medium text-gray-300">{u.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentSlide === 'persona' && (
              <div className="text-center space-y-8">
                <div className="inline-block rounded-full border border-amber-400/40 bg-amber-400/15 px-4 py-1.5 text-xs font-black uppercase tracking-[0.25em] text-amber-300">
                  {stats.playstyle.persona.badge}
                </div>
                <div className="space-y-3">
                  <p className="text-sm uppercase tracking-widest text-gray-400">
                    Your {stats.year} TFT Persona
                  </p>
                  <h2 className="text-5xl sm:text-6xl font-black bg-gradient-to-r from-amber-300 via-white to-cyan-300 bg-clip-text text-transparent">
                    {stats.playstyle.persona.title}
                  </h2>
                  <p className="mx-auto max-w-lg text-lg text-gray-300">
                    {stats.playstyle.persona.tagline}
                  </p>
                </div>

                {stats.achievements.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                    {stats.achievements.slice(0, 4).map((a) => (
                      <div
                        key={a.id}
                        className="rounded-2xl border border-white/10 bg-white/5 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{a.title}</span>
                          <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                            {a.metric}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-gray-400">{a.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={onExit}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-cyan-400 px-8 py-4 text-lg font-black text-slate-950 hover:brightness-110 transition"
                >
                  Explore Full Dashboard
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom navigation */}
      <div className="relative z-10 mx-auto flex w-full max-w-3xl items-center justify-between px-6 pb-8">
        <button
          onClick={prev}
          disabled={index === 0}
          className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-30 transition"
        >
          ← Previous
        </button>
        <span className="text-xs text-gray-500">
          {index + 1} / {slideIds.length} · Use ← → keys
        </span>
        {index < slideIds.length - 1 ? (
          <button
            onClick={next}
            className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-gray-200 transition"
          >
            Next →
          </button>
        ) : (
          <button
            onClick={onExit}
            className="rounded-xl bg-gradient-to-r from-amber-400 to-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:brightness-110 transition"
          >
            Full Dashboard →
          </button>
        )}
      </div>
    </div>
  )
}

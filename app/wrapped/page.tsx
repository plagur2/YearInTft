'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState, useCallback, useRef, Suspense } from 'react'
import type { YearlyStats } from '@/types/stats'
import WrappedStory from '@/components/wrapped/WrappedStory'
import WrappedDashboard from '@/components/wrapped/WrappedDashboard'

function WrappedContent() {
  const searchParams = useSearchParams()
  const summoner = searchParams.get('summoner')
  const region = searchParams.get('region')
  const startInStory = searchParams.get('story') === '1'
  const initialScope = searchParams.get('scope') === 'all' ? 'all' : 'year'

  const [scope, setScope] = useState<'year' | 'all'>(initialScope)
  const [selectedSet, setSelectedSet] = useState<number | 'all'>('all')
  const [stats, setStats] = useState<YearlyStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [autoSync, setAutoSync] = useState(false)
  const [cooldownSec, setCooldownSec] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [showStory, setShowStory] = useState(startInStory)

  const autoSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchStats = useCallback(
    async (
      targetScope: 'year' | 'all',
      targetSet: number | 'all',
      batchSize: number,
      isBackgroundSync = false
    ) => {
      if (!summoner || !region) {
        setError('Missing summoner name or region')
        setLoading(false)
        return null
      }

      try {
        if (isBackgroundSync) setSyncing(true)
        else setLoading(true)
        setError(null)

        const year = new Date().getFullYear()
        const params = new URLSearchParams({
          name: summoner,
          region,
          year: String(year),
          scope: targetScope,
          set: String(targetSet),
          batch: String(batchSize),
        })

        const response = await fetch(`/api/riot/stats?${params.toString()}`)

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
          throw new Error(errorData.error || `Failed to fetch stats: ${response.statusText}`)
        }

        const data: YearlyStats = await response.json()
        setStats(data)
        return data
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch stats'
        if (!isBackgroundSync) setError(errorMessage)
        console.error('Error fetching stats:', err)
        return null
      } finally {
        setLoading(false)
        setSyncing(false)
      }
    },
    [summoner, region]
  )

  // Initial load & scope/set changes
  const prevScopeRef = useRef<'year' | 'all' | null>(null)
  useEffect(() => {
    const isInitialOrScopeChange = prevScopeRef.current !== scope
    prevScopeRef.current = scope
    // Set filtering ALWAYS uses batch=0 (instant from cache, zero Riot API calls)
    const batch = isInitialOrScopeChange ? 40 : 0
    fetchStats(scope, selectedSet, batch, Boolean(stats))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, selectedSet, summoner, region])

  // Auto-sync loop
  useEffect(() => {
    if (!autoSync || !stats) return
    if (stats.syncStatus.remainingCount <= 0) {
      setAutoSync(false)
      setCooldownSec(0)
      return
    }

    const delaySec = stats.syncStatus.rateLimited
      ? Math.max(5, stats.syncStatus.retryAfterSeconds || 15)
      : 2

    setCooldownSec(delaySec)

    const tick = setInterval(() => {
      setCooldownSec((c) => (c > 1 ? c - 1 : 0))
    }, 1000)

    autoSyncTimerRef.current = setTimeout(async () => {
      clearInterval(tick)
      setCooldownSec(0)
      await fetchStats(scope, selectedSet, 40, true)
    }, delaySec * 1000)

    return () => {
      clearInterval(tick)
      if (autoSyncTimerRef.current) clearTimeout(autoSyncTimerRef.current)
    }
  }, [autoSync, stats, scope, selectedSet, fetchStats])

  const handleScopeChange = (newScope: 'year' | 'all') => {
    setAutoSync(false)
    setSelectedSet('all')
    setScope(newScope)
  }

  const handleSetChange = (newSet: number | 'all') => {
    setSelectedSet(newSet)
  }

  const handleSyncMore = () => {
    if (syncing) return
    fetchStats(scope, selectedSet, 40, true)
  }

  if (loading && !stats) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b14] text-white px-6">
        <div className="text-center space-y-5 max-w-md">
          <div className="mx-auto h-16 w-16 rounded-full border-4 border-amber-400/30 border-t-amber-400 animate-spin" />
          <div className="space-y-1">
            <p className="text-xl font-bold">Building your Year in TFT...</p>
            <p className="text-sm text-gray-400">
              Scanning all your sets, Solo &amp; Double Up matches, duo partners, and ranks.
            </p>
          </div>
        </div>
      </main>
    )
  }

  if (error || !stats) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b14] text-white px-6">
        <div className="text-center space-y-4 max-w-md rounded-3xl border border-red-400/30 bg-red-500/10 p-8">
          <h1 className="text-2xl font-bold text-red-300">Couldn&apos;t load stats</h1>
          <p className="text-sm text-gray-300">{error || 'Failed to load stats'}</p>
          <a
            href="/"
            className="inline-block mt-4 px-6 py-3 bg-gradient-to-r from-amber-400 to-cyan-400 text-slate-950 font-bold rounded-xl hover:brightness-110 transition"
          >
            Go Back
          </a>
        </div>
      </main>
    )
  }

  if (showStory) {
    return <WrappedStory stats={stats} onExit={() => setShowStory(false)} />
  }

  return (
    <WrappedDashboard
      stats={stats}
      scope={scope}
      selectedSet={selectedSet}
      syncing={syncing}
      autoSync={autoSync}
      cooldownSec={cooldownSec}
      onScopeChange={handleScopeChange}
      onSetChange={handleSetChange}
      onSyncMore={handleSyncMore}
      onToggleAutoSync={() => setAutoSync((v) => !v)}
      onPlayStory={() => setShowStory(true)}
    />
  )
}

export default function WrappedPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#070b14] text-white">
          <div className="mx-auto h-16 w-16 rounded-full border-4 border-amber-400/30 border-t-amber-400 animate-spin" />
        </main>
      }
    >
      <WrappedContent />
    </Suspense>
  )
}

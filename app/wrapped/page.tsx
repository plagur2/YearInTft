'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useState, Suspense } from 'react'
import type { YearlyStats } from '@/types/stats'
import WrappedStory from '@/components/wrapped/WrappedStory'
import WrappedDashboard from '@/components/wrapped/WrappedDashboard'

function WrappedContent() {
  const searchParams = useSearchParams()
  const summoner = searchParams.get('summoner')
  const region = searchParams.get('region')
  const startInStory = searchParams.get('story') === '1'

  const [stats, setStats] = useState<YearlyStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showStory, setShowStory] = useState(startInStory)

  useEffect(() => {
    if (!summoner || !region) {
      setError('Missing summoner name or region')
      setLoading(false)
      return
    }

    const fetchData = async () => {
      try {
        setLoading(true)
        setError(null)

        const year = new Date().getFullYear()
        const response = await fetch(
          `/api/riot/stats?name=${encodeURIComponent(summoner)}&region=${region}&year=${year}`
        )

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
          throw new Error(errorData.error || `Failed to fetch stats: ${response.statusText}`)
        }

        const data: YearlyStats = await response.json()
        setStats(data)
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch stats'
        setError(errorMessage)
        console.error('Error fetching stats:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [summoner, region])

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#070b14] text-white px-6">
        <div className="text-center space-y-5 max-w-md">
          <div className="mx-auto h-16 w-16 rounded-full border-4 border-amber-400/30 border-t-amber-400 animate-spin" />
          <div className="space-y-1">
            <p className="text-xl font-bold">Building your Year in TFT...</p>
            <p className="text-sm text-gray-400">
              Analyzing your Solo &amp; Double Up matches, duo partners, comps, and ranks.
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

  return <WrappedDashboard stats={stats} onPlayStory={() => setShowStory(true)} />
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

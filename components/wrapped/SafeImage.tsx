'use client'

import { useState } from 'react'

interface SafeImageProps {
  src: string
  alt: string
  className?: string
  fallbackClassName?: string
}

export default function SafeImage({
  src,
  alt,
  className = '',
  fallbackClassName = '',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false)

  if (failed || !src) {
    const initials = (alt || '?')
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase()

    return (
      <div
        title={alt}
        className={`flex items-center justify-center bg-gradient-to-br from-slate-700 to-slate-900 text-[11px] font-black text-amber-200 select-none ${className} ${fallbackClassName}`}
      >
        {initials}
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}

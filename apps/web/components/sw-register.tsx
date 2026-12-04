'use client'

import { useEffect } from 'react'

/** 운영 빌드에서만 서비스 워커를 등록한다(개발 중 캐시 꼬임 방지) */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return null
}
